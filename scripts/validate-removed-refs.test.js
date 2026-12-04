#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { findStaleRefs } = require('./validate-removed-refs.js');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function main() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'removed-refs-'));
  try {
    console.log('Running removed-refs validator tests...');
    const write = (rel, text) => {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.writeFileSync(path.join(root, rel), text);
    };
    write('.opencode/skills/x/SKILL.md', [
      'Ask @orchestrator to plan it.',
      'Run /plan-project first.',
      'Structural cleanups belong to the `refactoring` skill.',
      'See .opencode/skills/codebase-discovery/SKILL.md.',
      'Run `go test ./...` and `npm test`.',
      'Use /review-gate and the `security-audit` command.',
      '',
    ].join('\n'));
    write('site/src/content/docs/contributing/deprecation.md', 'The `orchestrator` agent was removed.\n');
    write('evals/reports/old.md', '@planner ran here.\n');

    const hits = findStaleRefs(root);
    const at = (line) => hits.some((h) => h.startsWith(`.opencode/skills/x/SKILL.md:${line} `));
    assert(at(1), `an @agent mention must be caught:\n${hits.join('\n')}`);
    assert(at(2), `a removed /command must be caught:\n${hits.join('\n')}`);
    assert(at(3), `a removed skill in backticks must be caught:\n${hits.join('\n')}`);
    assert(at(4), `a removed skill path must be caught:\n${hits.join('\n')}`);
    assert(!at(5), `\`go test\` is a command, not the go skill:\n${hits.join('\n')}`);
    assert(!at(6), `live names (review-gate, security-audit) must not be caught:\n${hits.join('\n')}`);
    assert(!hits.some((h) => h.includes('contributing/deprecation') || h.includes('evals/reports')), 'history files are exempt');
    console.log('✅ removed-refs validator tests passed');
  } catch (err) {
    console.error('❌ removed-refs validator tests failed');
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

main();
