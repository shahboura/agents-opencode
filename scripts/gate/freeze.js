#!/usr/bin/env node
'use strict';

/**
 * Freeze the current staged diff for the Review Gate.
 *
 * Writes .gate/diff.patch (exact staged changes) and .gate/manifest.json
 * (base/head SHA + staged-tree hash). Lenses cannot run git, so the snapshot
 * must be complete on disk.
 *
 * Lenses read .gate/review.patch instead: the same staged diff without deleted
 * files and lockfiles, which carry no reviewable logic and dominated earlier
 * review cost. Deleted paths are listed in .gate/deleted.txt so a lens can
 * still check for dangling references. diff.patch stays the exact record.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const lib = require('./lib.js');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function tryGit(args, cwd) {
  try {
    return git(args, cwd);
  } catch {
    return '';
  }
}

// True when the index differs from HEAD. `git diff --cached --quiet` exits 0
// for no differences and 1 for differences; anything else is a real error.
// `--ignore-submodules=none` (S1) keeps gitlink changes visible, matching the
// main diff below and `lib.listStagedFiles`.
function hasStagedChanges(cwd) {
  try {
    execFileSync('git', ['diff', '--cached', '--quiet', '--ignore-submodules=none'], { cwd });
    return false;
  } catch (err) {
    if (err.status === 1) {
      return true;
    }
    throw err;
  }
}

// Lockfiles at any depth: machine-written, and covered by the dependency audit.
const REVIEW_EXCLUDES = [
  ':(exclude,glob)**/package-lock.json',
  ':(exclude,glob)**/yarn.lock',
  ':(exclude,glob)**/pnpm-lock.yaml',
];

function reviewDiff(cwd) {
  return git(
    ['diff', '--cached', '--no-color', '--ignore-submodules=none', '--diff-filter=d', '--', '.', ...REVIEW_EXCLUDES],
    cwd
  );
}

function deletedPaths(cwd) {
  const out = git(['diff', '--cached', '--name-only', '--diff-filter=D', '-z'], cwd);
  return out.split('\0').filter(Boolean);
}

function resolveBase(cwd, head) {
  const upstreamMergeBase = tryGit(['merge-base', 'HEAD', '@{upstream}'], cwd);
  if (upstreamMergeBase) {
    return upstreamMergeBase;
  }
  for (const ref of ['main', 'master']) {
    const mergeBase = tryGit(['merge-base', 'HEAD', ref], cwd);
    if (mergeBase) {
      return mergeBase;
    }
  }
  return tryGit(['rev-parse', 'HEAD^'], cwd) || head;
}

function main() {
  const repoRoot = process.cwd();

  const head = tryGit(['rev-parse', 'HEAD'], repoRoot);
  const base = resolveBase(repoRoot, head);

  // Resolve the staged hash BEFORE creating .gate/ so a git failure cannot
  // leave a half-written snapshot directory behind (C-8).
  let stagedHash;
  try {
    stagedHash = lib.computeStagedHash(repoRoot);
  } catch (err) {
    console.error(`❌ gate:freeze could not read the staged tree: ${err.message}`);
    process.exit(1);
  }

  // Fail closed: a git error, or an index with changes that yields an empty
  // diff, must never be written as a valid snapshot (C-3). The step must also
  // be COMPLETE: `--ignore-submodules=none` is load-bearing (S1), or a user's
  // `diff.ignoreSubmodules` config would render a gitlink-only change as an
  // empty diff while the commit still moves the submodule pointer.
  let diff;
  try {
    diff = git(['diff', '--cached', '--no-color', '--ignore-submodules=none'], repoRoot);
  } catch (err) {
    console.error(`❌ gate:freeze could not read the staged diff: ${err.message}`);
    process.exit(1);
  }

  if (!diff.trim()) {
    let staged;
    try {
      staged = hasStagedChanges(repoRoot);
    } catch (err) {
      console.error(`❌ gate:freeze could not inspect the index: ${err.message}`);
      process.exit(1);
    }
    if (staged) {
      console.error('❌ gate:freeze refusing to freeze: the index has changes but the diff is empty.');
      process.exit(1);
    }
  }

  let classification;
  let added;
  try {
    classification = lib.classifyStaged(repoRoot);
    added = lib.listStagedAddedFiles(repoRoot);
  } catch (err) {
    console.error(`❌ gate:freeze could not classify the staged diff: ${err.message}`);
    process.exit(1);
  }

  // A non-trivial diff needs an approved plan with executable checks. The hash
  // binds the snapshot to that plan, so a later pass cannot cite a different one.
  const planPath = path.join(lib.gateDir(repoRoot), 'plan.md');
  let planHash = null;
  if (fs.existsSync(planPath)) {
    let planText;
    try {
      if (fs.lstatSync(planPath).isSymbolicLink()) {
        console.error('❌ gate:freeze refusing: .gate/plan.md is a symlink.');
        process.exit(1);
      }
      planText = fs.readFileSync(planPath, 'utf8');
    } catch (err) {
      console.error(`❌ gate:freeze could not read .gate/plan.md: ${err.message}`);
      process.exit(1);
    }
    const plan = lib.validatePlan(planText);
    if (!plan.ok) {
      if (classification.nonTrivial) {
        console.error(`❌ gate:freeze refusing: .gate/plan.md is not executable (${plan.reason}).`);
        console.error('   Add a "## Checks" section with "- run:" and "- expect:" pairs.');
        if (plan.acceptance === 0) {
          console.error('   It also states no acceptance criteria: add a "## Acceptance" section with "- " criteria.');
        }
        process.exit(1);
      }
      console.warn(`⚠️  .gate/plan.md is not executable (${plan.reason}); trivial diff, continuing.`);
    } else if (classification.nonTrivial && plan.acceptance === 0) {
      console.error('❌ gate:freeze refusing: .gate/plan.md states no acceptance criteria.');
      console.error('   Add a "## Acceptance" section with observable "- " criteria: what "done" looks like.');
      console.error('   The requirements lens judges the diff against them; without them it has no spec.');
      process.exit(1);
    } else {
      planHash = lib.hashText(planText);
    }
  } else if (classification.nonTrivial) {
    console.error('❌ gate:freeze refusing: a non-trivial diff requires .gate/plan.md.');
    console.error('   Write the approved plan with a "## Checks" section (- run: / - expect:), then re-freeze.');
    process.exit(1);
  }

  let review;
  let deleted;
  try {
    review = reviewDiff(repoRoot);
    deleted = deletedPaths(repoRoot);
  } catch (err) {
    console.error(`❌ gate:freeze could not build the review patch: ${err.message}`);
    process.exit(1);
  }

  const gate = lib.gateDir(repoRoot);
  fs.mkdirSync(gate, { recursive: true });

  fs.writeFileSync(lib.diffPath(repoRoot), diff ? `${diff}\n` : '');
  // A lockfile-only or deletion-only change filters to nothing; lenses would
  // then return INSUFFICIENT_DIFF, so they get the exact diff instead.
  const reviewFallback = !review && Boolean(diff);
  if (reviewFallback) {
    review = diff;
    console.warn('⚠️  review.patch would be empty (only lockfiles or deletions); using the full diff.');
  }
  fs.writeFileSync(path.join(gate, 'review.patch'), review ? `${review}\n` : '');
  fs.writeFileSync(path.join(gate, 'deleted.txt'), deleted.length ? `${deleted.join('\n')}\n` : '');
  fs.writeFileSync(
    lib.manifestPath(repoRoot),
    `${JSON.stringify({ schemaVersion: 1, base, head, stagedHash, planHash, createdAt: new Date().toISOString() }, null, 2)}\n`
  );

  const lines = diff ? diff.split('\n').length : 0;
  console.log('❄️  Gate snapshot frozen');
  const reviewLines = review ? review.split('\n').length : 0;
  console.log(`   Diff:      ${lib.diffPath(repoRoot)} (${lines} line(s))`);
  console.log(`   Review:    ${path.join(gate, 'review.patch')} (${reviewLines} line(s); ${deleted.length} deleted in deleted.txt)`);
  console.log(`   Manifest:  ${lib.manifestPath(repoRoot)}`);
  console.log(`   Base:      ${base || '(none)'}`);
  console.log(`   Head:      ${head || '(none)'}`);
  console.log(`   Staged:    ${stagedHash}`);
  console.log(`   Plan:      ${planHash ? planHash.slice(0, 12) : '(none)'}`);
  if (classification.nonTrivial) {
    // The runner reads this to pick lenses (see .opencode/commands/review-gate.md).
    const extra = [];
    if (classification.size === 'large') extra.push('requirements (large diff; or --skip-requirements "<reason>")');
    if (added.length > 0) extra.push(`ponytail (${added.length} added file(s))`);
    console.log(`   Size:      ${classification.size} (${classification.fileCount} file(s), ${classification.changedLines} changed line(s))`);
    console.log(`   Panel:     ${lib.BASE_PANEL.join(', ')}${extra.length ? ` + ${extra.join(' + ')}` : ''}`);
    console.log(`   Security:  ${classification.securityPaths.length ? `${classification.securityPaths.length} security-relevant path(s); a second delta round is allowed` : 'no security-relevant paths; one delta round at most'}`);
  }
  console.log('   Next: review the diff, then record `npm run gate:pass -- --verdict PASS` after a PASS');
}

module.exports = { REVIEW_EXCLUDES };

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error(`❌ gate:freeze failed: ${err.message}`);
    process.exit(1);
  }
}
