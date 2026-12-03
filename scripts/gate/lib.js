'use strict';

/**
 * Pure, testable helpers for the versioned Pre-Commit Review Gate.
 *
 * The gate is enforced by three artifacts:
 *   - .gate/diff.patch    frozen snapshot handed to review lenses
 *   - .gate/manifest.json base/head SHA + staged-tree hash written by `gate:freeze`
 *   - .gate/pass.json     approval marker written by `gate:pass`
 *
 * `precommit-check.js` only allows a commit when a PASS marker exists whose
 * `stagedHash` matches the current index, and never consumes the marker. A
 * staged tree identical to the parent tree (`HEAD^{tree}`; the empty tree for
 * an unborn HEAD) is exempt outright — the commit changes no content. Tree
 * equality, not the staged name list, is load-bearing (S1): the name list can
 * hide gitlink (submodule) changes that the commit itself includes. The
 * versioned post-commit hook deletes the marker once the commit object exists,
 * so an aborted commit keeps the approval, and any successful `git commit` —
 * including `--no-verify` and empty commits — consumes a pending marker.
 * Residual: if post-commit is missing or inert, or the commit is created by
 * `git merge` (which runs post-merge, not post-commit), a marker lingers; it
 * binds the staged TREE (not the diff against a base), so it could re-approve
 * the SAME tree once HEAD has moved.
 *
 * `classifyStagedDiff` is the single source of truth for gate tiering: a
 * non-trivial staged diff requires a Tier 2 panel holding at least the
 * BASE_PANEL lenses (security, code), and a large one also the requirements
 * lens or a recorded skip reason. Both `gate:pass` and the hook enforce that
 * rule through `evaluateMarker` so they can never diverge.
 */

const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PASS_VERDICTS = new Set(['PASS', 'PASS-WITH-CAVEATS']);
// A skip reason must say something a reviewer can act on.
const MIN_SKIP_REASON_LENGTH = 12;

function hashText(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

// Staged-diff risk surface: a change under any of these prefixes, to one of
// these root files, or to a lockfile at any depth is non-trivial no matter how
// few files it touches. Matching is case-folded on both sides (G4): on a
// case-insensitive filesystem `Scripts/` names the same tree as `scripts/`, so
// without folding a retyped path could slip a risk change past the gate.
const RISK_PATH_RULES = Object.freeze({
  // templates/ci/ is the CI gate users copy into their repositories.
  prefixes: ['scripts/', '.opencode/', '.github/', '.githooks/', 'site/', 'evals/', 'adapters/', 'templates/ci/'],
  // Comparison is against the case-folded path, so root-file entries must stay
  // lower-case. AGENTS.md is session-injected context (same family as
  // .opencode/): a one-file edit must still require the panel (S3).
  rootFiles: ['install.js', 'package.json', 'opencode.json', 'opencode.jsonc', '.gitleaks.toml', 'agents.md', '.gitmodules', '.npmrc'],
  // Matched at any depth: lockfiles, and .gitattributes, which can mark files
  // binary and so hide their line count from the size band.
  anyDepthNames: ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', '.gitattributes'],
});

// A staged diff touching more than this many files is non-trivial.
const NON_TRIVIAL_FILE_LIMIT = 2;

// Lens tiering (GATE-6, #191). Lens cost is per run, not per line, so the panel
// is sized by risk: every non-trivial diff needs the base panel; only a large
// diff also needs `requirements` (or a recorded reason it does not apply).
// `ponytail` is suggested when files are added; `architecture` and `judge` are
// added by the runner's judgment (shared module or public contract; 3+ lenses),
// which a script cannot decide.
const BASE_PANEL = Object.freeze(['security', 'code']);

// Size bands. Small: at most SMALL_FILE_LIMIT files and SMALL_LINE_LIMIT
// changed lines. Large: more than LARGE_FILE_LIMIT files or LARGE_LINE_LIMIT
// changed lines. Medium: everything between.
const SMALL_FILE_LIMIT = 3;
const SMALL_LINE_LIMIT = 150;
const LARGE_FILE_LIMIT = 12;
const LARGE_LINE_LIMIT = 600;

// Security-relevant paths: a delta re-review gets a second round only when its
// changes touch one of these. A subset of RISK_PATH_RULES (a test enforces it),
// so a security-relevant change is never trivial. Matching is case-folded.
const SECURITY_PATH_RULES = Object.freeze({
  prefixes: [
    '.github/', '.githooks/', 'scripts/gate/', 'templates/ci/',
    '.opencode/agents/', '.opencode/commands/', '.opencode/instructions/', '.opencode/lib/', '.opencode/plugins/',
    '.opencode/skills/',
  ],
  rootFiles: RISK_PATH_RULES.rootFiles,
  anyDepthNames: RISK_PATH_RULES.anyDepthNames,
});

function gateDir(repoRoot) {
  return path.join(repoRoot, '.gate');
}

function diffPath(repoRoot) {
  return path.join(gateDir(repoRoot), 'diff.patch');
}

function manifestPath(repoRoot) {
  return path.join(gateDir(repoRoot), 'manifest.json');
}

function passMarkerPath(repoRoot) {
  return path.join(gateDir(repoRoot), 'pass.json');
}

// Hash of the exact staged tree (git index). Deterministic for a given index.
function computeStagedHash(cwd) {
  return execFileSync('git', ['write-tree'], { cwd, encoding: 'utf8' }).trim();
}

// Well-known SHA-1 hash of the empty tree; last-resort fallback for the
// unborn-HEAD comparison when git itself cannot resolve the empty tree.
const EMPTY_TREE_HASH = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

// Tree hash of HEAD — the parent tree a pending commit would extend. Deciding
// the empty-commit exemption on tree equality (write-tree vs this) is what
// makes a gitlink-only "empty list" impossible to exempt: `write-tree` includes
// gitlink entries even when diff-based listing goes blind (S1). For an unborn
// HEAD there is no commit to compare against, so the terminus is the empty
// tree — resolved through git itself (`git mktree`) so the hash matches the
// repository's object format (SHA-1/SHA-256).
function computeHeadTree(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--verify', 'HEAD^{tree}'], { cwd, encoding: 'utf8' }).trim();
  } catch {
    try {
      return execFileSync('git', ['mktree'], { cwd, encoding: 'utf8', input: '' }).trim();
    } catch {
      return EMPTY_TREE_HASH;
    }
  }
}

// Staged file list from the git index (repo-relative paths). NUL-separated so
// paths with spaces or non-ASCII characters come back verbatim instead of
// C-quoted, which keeps the classifier input exact. `--no-renames` is
// load-bearing (G2): with rename detection on, git reports only the rename
// destination, so `git mv scripts/x.js docs/x.js` would hide the risk path;
// with it off the rename is a delete + add and BOTH sides are listed. The flag
// also overrides any `diff.renames` config. `--ignore-submodules=none` is
// load-bearing (S1) for the same reason: a `diff.ignoreSubmodules` config (or
// a git default of `all`) hides gitlink changes here while the commit still
// moves the submodule pointer.
function listStagedFiles(cwd) {
  const out = execFileSync('git', ['diff', '--cached', '--name-only', '--no-renames', '--ignore-submodules=none', '-z'], { cwd, encoding: 'utf8' });
  return out.split('\0').filter(Boolean);
}

// Repo-relative paths of staged changes that involve a gitlink (index mode
// 160000, i.e. a submodule pointer). Only the pointer appears in the
// superproject diff — the submodule content it references is not reviewable
// from it — so the classifier treats any staged gitlink as non-trivial. Parses the raw diff
// because `--name-only` drops the mode; `--no-renames` keeps every record a
// meta/path pair (with -z, a rename record would carry two paths), and NUL
// separation keeps paths with spaces/non-ASCII verbatim.
function listStagedGitlinks(cwd) {
  const out = execFileSync(
    'git',
    ['diff', '--cached', '--raw', '-z', '--no-renames', '--ignore-submodules=none'],
    { cwd, encoding: 'utf8' }
  );
  const parts = out.split('\0');
  const gitlinkPaths = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const meta = parts[i];
    if (!meta.startsWith(':')) {
      continue;
    }
    const [oldMode, newMode] = meta.slice(1).split(' ');
    if (oldMode === '160000' || newMode === '160000') {
      gitlinkPaths.push(parts[i + 1]);
    }
  }
  return gitlinkPaths;
}

// Total added + deleted lines in the staged diff, from `--numstat`. Same flags
// as listStagedFiles, so both sides of a rename and gitlink changes are
// counted. A file git reports as binary ("-") has no line count, so it counts
// as more than LARGE_LINE_LIMIT: unmeasured content must not shrink the band.
function countStagedLines(cwd) {
  const out = execFileSync(
    'git',
    ['diff', '--cached', '--numstat', '--no-renames', '--ignore-submodules=none', '-z'],
    { cwd, encoding: 'utf8' }
  );
  let total = 0;
  for (const record of out.split('\0')) {
    const match = record.match(/^(\d+|-)\t(\d+|-)\t/);
    if (match) {
      total += match[1] === '-' || match[2] === '-'
        ? LARGE_LINE_LIMIT + 1
        : Number(match[1]) + Number(match[2]);
    }
  }
  return total;
}

// Repo-relative paths of staged files that are new. Rename detection stays on
// here, so a moved file is not counted as added.
function listStagedAddedFiles(cwd) {
  const out = execFileSync(
    'git',
    ['diff', '--cached', '--name-only', '--find-renames', '--diff-filter=A', '-z'],
    { cwd, encoding: 'utf8' }
  );
  return out.split('\0').filter(Boolean);
}

// Normalize a repo-relative path: forward slashes, no leading './'.
function normalizeRepoPath(filePath) {
  return filePath.replace(/\\/g, '/').replace(/^\.\//, '');
}

function matchesPathRules(rules, filePath) {
  // Case-folded on both sides (G4) so a case variant cannot bypass the gate.
  const normalized = normalizeRepoPath(filePath).toLowerCase();
  return rules.rootFiles.includes(normalized)
    || rules.prefixes.some((prefix) => normalized.startsWith(prefix))
    || rules.anyDepthNames.includes(path.basename(normalized));
}

function isRiskPath(filePath) {
  return matchesPathRules(RISK_PATH_RULES, filePath);
}

// Pure: size band of a diff. Without a line count the band is 'large', so a
// caller that forgets to measure the diff fails closed.
function sizeBand(fileCount, changedLines) {
  if (changedLines === undefined || fileCount > LARGE_FILE_LIMIT || changedLines > LARGE_LINE_LIMIT) {
    return 'large';
  }
  if (fileCount > SMALL_FILE_LIMIT || changedLines > SMALL_LINE_LIMIT) {
    return 'medium';
  }
  return 'small';
}

// Join a path list into a single line, bounded so refusal messages stay readable.
function formatFileList(files, max = 12) {
  if (files.length <= max) {
    return files.join(', ');
  }
  return `${files.slice(0, max).join(', ')}, (+${files.length - max} more)`;
}

// Pure: classify a staged file list as trivial or non-trivial.
// Non-trivial when it touches more than NON_TRIVIAL_FILE_LIMIT files, any
// path matched by RISK_PATH_RULES, or any staged gitlink (submodule pointer)
// reported by the caller in `options.gitlinkPaths` (normally from
// listStagedGitlinks): only the pointer appears in the superproject diff, so
// the content a gitlink references cannot be reviewed from it — a gitlink must
// never pass as a trivial Tier 1 change. Trivial otherwise (e.g. docs-only
// changes or at most 2 non-risk files).
function classifyStagedDiff(files, options) {
  const paths = (Array.isArray(files) ? files : [])
    .filter((file) => typeof file === 'string' && file.trim())
    .map((file) => normalizeRepoPath(file.trim()));
  const gitlinkPaths = ((options && Array.isArray(options.gitlinkPaths)) ? options.gitlinkPaths : [])
    .filter((file) => typeof file === 'string' && file.trim())
    .map((file) => normalizeRepoPath(file.trim()));
  const riskPaths = paths.filter(isRiskPath);
  const nonTrivial = paths.length > NON_TRIVIAL_FILE_LIMIT || riskPaths.length > 0 || gitlinkPaths.length > 0;

  const reasons = [];
  if (paths.length > NON_TRIVIAL_FILE_LIMIT) {
    reasons.push(`${paths.length} staged files (more than ${NON_TRIVIAL_FILE_LIMIT}): ${formatFileList(paths)}`);
  }
  if (riskPaths.length > 0) {
    reasons.push(`risk path(s): ${formatFileList(riskPaths)}`);
  }
  if (gitlinkPaths.length > 0) {
    reasons.push(`gitlink (submodule) change(s): ${formatFileList(gitlinkPaths)}`);
  }

  const changedLines = options && Number.isFinite(options.changedLines) && options.changedLines >= 0
    ? options.changedLines
    : undefined;
  const size = nonTrivial ? sizeBand(paths.length, changedLines) : 'trivial';
  const securityPaths = paths.filter((file) => matchesPathRules(SECURITY_PATH_RULES, file));

  return { nonTrivial, fileCount: paths.length, changedLines, size, riskPaths, securityPaths, reasons };
}

// Classify the current index. freeze, gate:pass, and the hook all use this, so
// their classifications cannot diverge. Throws on a git error; callers fail closed.
function classifyStaged(cwd) {
  return classifyStagedDiff(listStagedFiles(cwd), {
    gitlinkPaths: listStagedGitlinks(cwd),
    changedLines: countStagedLines(cwd),
  });
}

function isPassVerdict(verdict) {
  return PASS_VERDICTS.has(verdict);
}

function isSkipGate(env) {
  return ((env || process.env).SKIP_GATE === '1');
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

// Number of DISTINCT lenses recorded in a marker (G6): trimmed, case-folded
// names, so `["code", "Code", " code "]` counts once and `--lenses code,code`
// cannot fake a Tier 2 panel. Accepts both the legacy string form and the
// structured `{ name, ... }` form added for hash-bound lens evidence. Legacy
// markers predating the `lenses` field (or with a malformed value) count as 0,
// which fails closed for non-trivial diffs without crashing the hook.
function lensNameOf(lens) {
  const raw = typeof lens === 'string' ? lens : lens && lens.name;
  return typeof raw === 'string' ? raw.trim() : '';
}

// The lenses the pack actually ships. Arbitrary names would let a caller mint a
// "panel" out of two strings that no reviewer ever ran.
const ALLOWED_LENSES = ['requirements', 'code', 'security', 'ux-responsive', 'architecture', 'ponytail'];

function isAllowedLensName(name) {
  return ALLOWED_LENSES.includes(String(name || '').trim().toLowerCase());
}

// A gate plan must carry executable checks ("## Checks": one "- run:" per
// "- expect:") and, for non-trivial diffs, at least one observable acceptance
// criterion ("## Acceptance"). The criterion count is returned so the caller
// decides whether the diff is non-trivial enough to require it.
function validatePlan(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { ok: false, reason: 'plan is empty', acceptance: 0 };
  }
  let section = null;
  let inFence = false;
  let runs = 0;
  let expects = 0;
  let acceptance = 0;
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }
    if (/^\s{4,}\S/.test(line)) {
      // An indented block is a quoted example, not plan content.
      continue;
    }
    const heading = trimmed.match(/^(#{2,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const name = heading[2].trim();
      if (level === 2 && /^checks$/i.test(name)) {
        section = 'checks';
      } else if (level === 2 && /^acceptance( criteria)?$/i.test(name)) {
        section = 'acceptance';
      } else {
        section = null;
      }
      continue;
    }
    if (section === 'checks') {
      const run = trimmed.match(/^-\s*run:\s*(\S.*)$/);
      if (run) {
        // A placeholder command is not an executable check.
        if (/^(true|:|exit(\s+0)?|echo|#.*)$/i.test(run[1].trim())) {
          return { ok: false, reason: `"- run:" is a placeholder: ${run[1].trim()}`, acceptance };
        }
        runs += 1;
      } else if (/^-\s*expect:\s*\S/.test(trimmed)) {
        expects += 1;
      }
    } else if (section === 'acceptance') {
      if (line === trimmed && /^-\s+(\[[ xX]\]\s*)?\S/.test(trimmed) && !/^-\s*(run|expect):/i.test(trimmed)) {
        acceptance += 1;
      }
    }
  }
  if (runs === 0) {
    return { ok: false, reason: 'no "- run:" line under "## Checks"', acceptance };
  }
  if (runs !== expects) {
    return { ok: false, reason: `${runs} "- run:" line(s) but ${expects} "- expect:" line(s)`, acceptance };
  }
  return { ok: true, acceptance };
}

// Distinct, allowed, non-FAIL lens names in a marker, case-folded.
function markerLensNames(passData) {
  const distinct = new Set();
  if (!passData || !Array.isArray(passData.lenses)) {
    return distinct;
  }
  for (const lens of passData.lenses) {
    // A lens that recorded FAIL does not count toward a passing panel.
    if (lens && typeof lens === 'object' && String(lens.verdict || '').toUpperCase() === 'FAIL') {
      continue;
    }
    const name = lensNameOf(lens);
    if (name && isAllowedLensName(name)) {
      distinct.add(name.toLowerCase());
    }
  }
  return distinct;
}

function markerLensCount(passData) {
  return markerLensNames(passData).size;
}

// Parse `.gate/lens-<name>.md`. The lens writes a short header; `gate:pass`
// verifies the hash rather than trusting a self-reported count in the CLI.
// Only the header block counts: the first blank line ends it, so free-text
// notes cannot inject `verdict: PASS`. Duplicate, unknown, or malformed fields
// invalidate the file instead of being silently ignored.
const LENS_EVIDENCE_FIELDS = new Set(['lens', 'stagedHash', 'verdict', 'findings', 'fixed', 'high', 'model', 'createdAt']);
const SAFE_LENS_NAME = /^[a-z0-9][a-z0-9-]*$/i;

function isSafeLensName(name) {
  return typeof name === 'string' && SAFE_LENS_NAME.test(name);
}

function readLensEvidence(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
  const evidence = { path: filePath };
  const seen = new Set();
  for (const line of text.split('\n')) {
    if (!line.trim()) {
      break;
    }
    const match = line.match(/^([A-Za-z][A-Za-z0-9]*)\s*:\s*(.*?)\s*$/);
    if (!match) {
      return null;
    }
    const key = match[1];
    if (!LENS_EVIDENCE_FIELDS.has(key) || seen.has(key) || !match[2]) {
      return null;
    }
    seen.add(key);
    if (key === 'verdict' && !/^(PASS|FAIL)$/.test(match[2])) {
      return null;
    }
    if (key === 'findings' || key === 'fixed' || key === 'high') {
      if (!/^\d+$/.test(match[2])) {
        return null;
      }
      evidence[key] = Number.parseInt(match[2], 10);
    } else {
      evidence[key] = match[2];
    }
  }
  if (!evidence.lens || !evidence.stagedHash || !evidence.verdict || evidence.findings === undefined) {
    return null;
  }
  evidence.body = text.split(/\r?\n\r?\n/).slice(1).join('\n\n');
  return evidence;
}

// Anti-rubber-stamp checks on a lens report; gate:pass and gate:summary share them.
// The body carries the finding table (| ID | Severity | Location | Finding |
// Scenario | Fix | Script? |) and, for a clean lens, a `checked:` line.
// Returns the list of problems.
function lensReportProblems(evidence) {
  const problems = [];
  const body = evidence.body || '';
  const rows = body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'))
    .map((line) => line.replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()))
    .filter((cells) => !/^id$/i.test(cells[0]) && !cells.every((cell) => /^:?-+:?$/.test(cell)));
  if (rows.length !== evidence.findings) {
    problems.push(`records ${evidence.findings} finding(s) but the report has ${rows.length} row(s)`);
  }
  rows.forEach((cells, index) => {
    if (!/\S:\d+/.test(cells[2] || '')) {
      problems.push(`row ${index + 1} needs a file:line location`);
    }
    // Scenario is third from the end, so a literal `|` inside the Finding text
    // (for example a code span) does not shift it.
    if (cells.length < 7 || !cells[cells.length - 3]) {
      problems.push(`row ${index + 1} needs a failure scenario`);
    }
  });
  if (evidence.verdict === 'PASS' && evidence.high > 0) {
    problems.push(`PASS with ${evidence.high} unfixed high or critical finding(s)`);
  }
  if (evidence.verdict === 'PASS' && evidence.high === undefined && rows.some((cells) => /^(high|critical)$/i.test(cells[1] || ''))) {
    problems.push('the report has high or critical rows: record --high <unfixed count> (0 when all are fixed)');
  }
  if (evidence.verdict === 'PASS' && evidence.findings === 0 && !/^checked:[ \t]*\S.{9,}/m.test(body)) {
    problems.push('a 0-finding PASS needs a "checked: <files and concerns covered>" line');
  }
  return problems;
}

// Collect evidence files for the lens names passed to `gate:pass`. Every lens
// with a file must bind to the frozen snapshot; a missing file is tolerated for
// a trivial diff and refused for a non-trivial panel, where a name is not a
// review. Names are restricted to a safe charset so a CLI value like
// `../x` cannot read outside `.gate/`.
function collectLensEvidence(gateDirPath, lensNames, expectedHash) {
  const entries = [];
  const mismatched = [];
  const missing = [];
  const inconsistent = [];
  const seen = new Set();
  for (const rawName of lensNames) {
    const name = lensNameOf(rawName);
    if (!name || seen.has(name.toLowerCase())) {
      continue;
    }
    seen.add(name.toLowerCase());
    const evidencePath = isSafeLensName(name)
      ? path.join(gateDirPath, `lens-${name.toLowerCase()}.md`)
      : null;
    if (!evidencePath || !fs.existsSync(evidencePath)) {
      entries.push({ name });
      missing.push(name);
      continue;
    }
    const evidence = readLensEvidence(evidencePath);
    if (!evidence || evidence.lens.toLowerCase() !== name.toLowerCase()) {
      entries.push({ name });
      mismatched.push(name);
      continue;
    }
    entries.push({
      name,
      verdict: evidence.verdict,
      findingsFile: evidence.path,
      findings: evidence.findings,
      stagedHash: evidence.stagedHash,
    });
    if (evidence.stagedHash !== expectedHash) {
      mismatched.push(name);
    }
    for (const problem of lensReportProblems(evidence)) {
      inconsistent.push(`${name}: ${problem}`);
    }
  }
  return { entries, mismatched, missing, inconsistent };
}

// Decide whether a marker approves the current staged tree. Pure: no I/O.
// `classification` (from classifyStagedDiff) is REQUIRED (G5): omitting it
// would silently skip the lens rule, so a missing or malformed value throws
// instead of failing open. When the diff is non-trivial the marker must record
// the BASE_PANEL lenses (distinct, non-FAIL, hash-bound), so a single-lens (or
// legacy 0-lens) marker cannot approve a risk-surface change.
function evaluateMarker(passData, currentStagedHash, classification) {
  if (!classification || typeof classification.nonTrivial !== 'boolean') {
    throw new TypeError('evaluateMarker requires the classification from classifyStagedDiff(); refusing to skip the lens rule.');
  }
  if (!passData || typeof passData !== 'object') {
    return { allowed: false, reason: 'no pass marker found' };
  }
  if (!isPassVerdict(passData.verdict)) {
    return { allowed: false, reason: `pass marker verdict is '${passData.verdict}'` };
  }
  if (!passData.stagedHash || passData.stagedHash !== currentStagedHash) {
    return { allowed: false, reason: 'staged tree changed since the gate passed' };
  }
  // `gate:pass` refuses a FAIL lens; the hook must not accept a marker that
  // records one, or a hand-written marker could satisfy the panel with it.
  const lenses = Array.isArray(passData.lenses) ? passData.lenses : [];
  if (lenses.some((lens) => String((lens && lens.verdict) || '').toUpperCase() === 'FAIL')) {
    return { allowed: false, reason: 'pass marker records a lens that returned FAIL' };
  }
  if (classification.nonTrivial) {
    const names = markerLensNames(passData);
    const missingBase = BASE_PANEL.filter((name) => !names.has(name));
    if (missingBase.length > 0) {
      return {
        allowed: false,
        reason: `non-trivial diff requires the base panel (${BASE_PANEL.join(', ')}); missing: ${missingBase.join(', ')}`,
      };
    }
    // A classification without a size band (hand-built, or from an older
    // caller) is treated as large, so the requirements rule fails closed.
    const large = classification.size !== 'small' && classification.size !== 'medium';
    const skipped =
      typeof passData.skippedRequirements === 'string' ? passData.skippedRequirements.trim() : '';
    if (large && !names.has('requirements') && skipped.length < MIN_SKIP_REASON_LENGTH) {
      return {
        allowed: false,
        reason: 'large diff requires the requirements lens or a recorded --skip-requirements reason',
      };
    }
    // A lens name is not a review: every counted lens must carry the hash-bound
    // evidence `gate:lens` writes, so a hand-written marker cannot claim a panel.
    const unbound = lenses.filter((lens) => {
      if (!lens || typeof lens !== 'object') {
        return true;
      }
      return lens.stagedHash !== currentStagedHash;
    });
    if (unbound.length > 0) {
      const unboundNames = unbound.map((lens) => lensNameOf(lens) || 'unnamed').join(', ');
      return {
        allowed: false,
        reason: `non-trivial diff requires hash-bound evidence per lens; no evidence for: ${unboundNames}`,
      };
    }
  }
  return { allowed: true, reason: 'gate pass marker matches the staged tree' };
}

module.exports = {
  gateDir,
  diffPath,
  manifestPath,
  passMarkerPath,
  computeStagedHash,
  computeHeadTree,
  listStagedFiles,
  listStagedGitlinks,
  countStagedLines,
  listStagedAddedFiles,
  classifyStagedDiff,
  classifyStaged,
  BASE_PANEL,
  RISK_PATH_RULES,
  SECURITY_PATH_RULES,
  SMALL_FILE_LIMIT,
  SMALL_LINE_LIMIT,
  LARGE_FILE_LIMIT,
  LARGE_LINE_LIMIT,
  markerLensCount,
  isSafeLensName,
  isAllowedLensName,
  ALLOWED_LENSES,
  validatePlan,
  readLensEvidence,
  collectLensEvidence,
  lensReportProblems,
  isPassVerdict,
  isSkipGate,
  readJson,
  evaluateMarker,
  MIN_SKIP_REASON_LENGTH,
  hashText,
};
