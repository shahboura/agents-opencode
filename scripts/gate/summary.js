#!/usr/bin/env node
'use strict';

/**
 * Print the Review Gate summary for the PR body (`npm run gate:summary`).
 *
 * Reads the `.gate/lens-*.md` reports for the frozen snapshot, applies the same
 * consistency checks as `gate:pass`, and prints a markdown block: a risk-path
 * line, the tier, and per lens the model, verdict, findings raised and fixed, and
 * the unfixed high or critical count. The block is also written to
 * `.gate/summary.md`, because the pass marker is consumed by the commit. Refuses
 * (exit 1) on a stale or inconsistent report, a FAIL, or a missing required lens.
 * Run it before committing.
 */

const fs = require('fs');
const path = require('path');
const lib = require('./lib.js');

function main(repoRoot = process.cwd()) {
  const manifest = lib.readJson(lib.manifestPath(repoRoot));
  if (!manifest || !manifest.stagedHash) {
    console.error('❌ gate:summary requires .gate/manifest.json: run `npm run gate:freeze` first.');
    return 1;
  }
  if (lib.computeStagedHash(repoRoot) !== manifest.stagedHash) {
    console.error('❌ gate:summary: the staged tree changed after the freeze. Re-freeze and re-run the lenses.');
    return 1;
  }
  const classification = lib.classifyStaged(repoRoot);
  const gate = lib.gateDir(repoRoot);
  const problems = [];
  const reports = [];
  const stale = [];
  const files = fs.existsSync(gate) ? fs.readdirSync(gate).filter((f) => /^lens-.+\.md$/.test(f)).sort() : [];
  for (const file of files) {
    const name = file.slice(5, -3);
    const ev = lib.readLensEvidence(path.join(gate, file));
    if (!ev || ev.lens.toLowerCase() !== name || !lib.isAllowedLensName(name)) {
      problems.push(`${file}: malformed, or not an allowed lens`);
      continue;
    }
    if (ev.stagedHash !== manifest.stagedHash) {
      stale.push(name); // a leftover from an earlier freeze: ignored unless the lens is required
      continue;
    }
    if (ev.verdict === 'FAIL') {
      problems.push(`${name}: verdict FAIL`);
    }
    problems.push(...lib.lensReportProblems(ev).map((p) => `${name}: ${p}`));
    reports.push({ ...ev, name });
  }

  const marker = lib.readJson(lib.passMarkerPath(repoRoot));
  const skipped = marker && marker.stagedHash === manifest.stagedHash ? marker.skippedRequirements : undefined;
  const required = classification.nonTrivial ? [...lib.BASE_PANEL] : [];
  if (classification.size === 'large' && !skipped) {
    required.push('requirements');
  }
  for (const name of required.filter((n) => !reports.some((r) => r.name === n))) {
    problems.push(`missing required lens: ${name}${stale.includes(name) ? ' (its report is stale: it reviewed a different snapshot)' : ''}`);
  }
  if (problems.length > 0) {
    console.error('❌ gate:summary refusing:');
    for (const problem of problems) {
      console.error(`   - ${problem}`);
    }
    return 1;
  }

  const risk = classification.riskPaths;
  const out = [
    risk.length > 0
      ? `Risk path: read the diff (${risk.join(', ')})`
      : 'No risk path: merge from summary',
    '',
    `Review gate: ${classification.nonTrivial ? `non-trivial, ${classification.size}` : 'trivial (Tier 1 only, no lenses)'}`,
  ];
  if (reports.length > 0) {
    out.push('', '| Lens | Model | Verdict | Raised | Fixed | High/critical open |', '|---|---|---|---|---|---|');
    for (const r of reports) {
      out.push(`| ${r.name} | ${r.model || 'n/a'} | ${r.verdict} | ${r.findings} | ${r.fixed ?? 'n/a'} | ${r.high ?? 'n/a'} |`);
    }
  }
  if (skipped) {
    out.push('', `Skipped lens: requirements (${skipped})`);
  }
  const text = `${out.join('\n')}\n`;
  fs.writeFileSync(path.join(gate, 'summary.md'), text);
  process.stdout.write(text);
  return 0;
}

module.exports = { main };

if (require.main === module) {
  process.exit(main());
}
