#!/usr/bin/env node
'use strict';

const { spawnSync } = require('child_process');

const isWin = process.platform === 'win32';

const checks = [
  {
    name: 'Validate agent configurations',
    command: process.execPath,
    args: ['scripts/validate-agents.js'],
  },
  {
    name: 'Validate OpenCode schema conformance',
    command: process.execPath,
    args: ['scripts/validate-opencode-schema.js', '--strict'],
  },
  {
    name: 'Validate OpenCode v2-strict schema conformance',
    command: process.execPath,
    args: ['scripts/validate-opencode-schema.js', '--v2-strict'],
  },
  {
    name: 'Validate command docs parity',
    command: process.execPath,
    args: ['scripts/validate-command-matrices.js'],
  },
  {
    name: 'Validate inventory counts',
    command: process.execPath,
    args: ['scripts/validate-inventory.js'],
  },
  {
    name: 'Check knowledge graph freshness',
    command: process.execPath,
    args: ['scripts/check-graph-freshness.js', '--strict'],
  },
  {
    name: 'Run risk-path assessment tests',
    command: process.execPath,
    args: ['scripts/assess-risk-path.test.js'],
  },
  {
    name: 'Run installer lifecycle tests',
    command: process.execPath,
    args: ['scripts/test-installer.js'],
  },
  {
    name: 'Validate documentation links',
    command: process.execPath,
    args: ['scripts/validate-docs.js'],
  },
  {
    name: 'Validate changelog capability labels',
    command: process.execPath,
    args: ['scripts/validate-changelog-labels.js'],
  },
  {
    name: 'Validate no references to removed components',
    command: process.execPath,
    args: ['scripts/validate-removed-refs.js'],
  },
  {
    name: 'Run removed-refs validator tests',
    command: process.execPath,
    args: ['scripts/validate-removed-refs.test.js'],
  },
  {
    name: 'Lint CI templates (actionlint, shellcheck)',
    command: process.execPath,
    args: ['scripts/validate-ci-templates.js'],
  },
  {
    name: 'Run CI template lint tests',
    command: process.execPath,
    args: ['scripts/validate-ci-templates.test.js'],
  },
  {
    name: 'Validate session state',
    command: process.execPath,
    args: ['scripts/validate-session-state.js'],
  },
  {
    name: 'Validate project state template',
    command: process.execPath,
    args: ['scripts/validate-session-state.js', '--file', 'templates/state/session-state.json'],
  },
  {
    name: 'Run docs validator tests',
    command: process.execPath,
    args: ['scripts/validate-docs.test.js'],
  },
  {
    name: 'Run slop-check tests',
    command: process.execPath,
    args: ['scripts/slop-check.test.js'],
  },
  {
    name: 'Run agent validator tests',
    command: process.execPath,
    args: ['scripts/validate-agents.test.js'],
  },
  {
    name: 'Run agent permission tests',
    command: process.execPath,
    args: ['scripts/agent-permissions.test.js'],
  },
  {
    name: 'Run OpenCode schema validator tests',
    command: process.execPath,
    args: ['scripts/validate-opencode-schema.test.js'],
  },
  {
    name: 'Run plugin guard tests',
    command: process.execPath,
    args: ['scripts/plugin-guards.test.js'],
  },
  {
    name: 'Run plugin v2 guard parity tests',
    command: process.execPath,
    args: ['scripts/plugin-v2.test.js'],
  },
  {
    name: 'Run OpenCode target adapter tests',
    command: process.execPath,
    args: ['scripts/opencode-target.test.js'],
  },
  {
    name: 'Run pre-commit gate tests',
    command: process.execPath,
    args: ['scripts/gate/gate.test.js'],
  },
  {
    name: 'Run agent eval harness',
    command: process.execPath,
    args: ['evals/harness/run-evals.js'],
  },
  {
    name: 'Run agent eval harness tests',
    command: process.execPath,
    args: ['scripts/eval-harness.test.js'],
  },
  {
    name: 'Run changelog validator tests',
    command: process.execPath,
    args: ['scripts/validate-changelog-labels.test.js'],
  },
  {
    name: 'Run session-state validator tests',
    command: process.execPath,
    args: ['scripts/validate-session-state.test.js'],
  },
  {
    name: 'Run handoff generator tests',
    command: process.execPath,
    args: ['scripts/generate-handoff.test.js'],
  },
  {
    name: 'Validate context size threshold',
    command: process.execPath,
    args: ['scripts/check-context-size.js', '--check'],
  },
  {
    name: 'Run npx package integrity tests',
    command: process.execPath,
    args: ['scripts/test-npx-integrity.js'],
  },
  {
    name: 'Lint markdown files',
    command: isWin ? 'npm.cmd' : 'npm',
    args: ['run', 'lint:md'],
    shell: isWin,
  },
];

function runCheck(check) {
  const result = spawnSync(check.command, check.args, {
    cwd: process.cwd(),
    env: process.env,
    encoding: 'utf8',
    shell: check.shell === true,
    timeout: 600000,
  });

  const errorOutput = result.error ? `${result.error.message}\n` : '';
  const output = `${errorOutput}${result.stdout || ''}${result.stderr || ''}`.trim();
  const ok = result.status === 0;

  return {
    ...check,
    ok,
    code: result.status,
    output,
  };
}

function main() {
  console.log('🩺 OpenCode Agents doctor\n');

  const results = checks.map(runCheck);

  for (const result of results) {
    const prefix = result.ok ? '✅' : '❌';
    console.log(`${prefix} ${result.name}`);

    if (!result.ok && result.output) {
      console.log(result.output);
      console.log('');
    }
  }

  const failed = results.filter((result) => !result.ok);

  console.log('—'.repeat(60));
  if (failed.length === 0) {
    console.log('✅ Doctor checks passed');
    process.exitCode = 0;
    return;
  }

  console.log(`❌ Doctor detected ${failed.length} failing check(s)`);
  process.exitCode = 1;
}

main();
