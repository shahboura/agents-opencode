#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const repoRoot = process.cwd();
const harnessPath = path.join(repoRoot, 'evals', 'harness', 'run-evals.js');
const fixturesRoot = path.join(repoRoot, 'scripts', 'fixtures', 'eval-harness');

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function runHarness(cwd, args = []) {
  try {
    const output = execFileSync(process.execPath, [harnessPath, ...args], {
      cwd,
      encoding: 'utf8',
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    return {
      status: 0,
      output,
    };
  } catch (err) {
    return {
      status: err.status ?? 1,
      output: `${err.stdout || ''}${err.stderr || ''}`,
    };
  }
}

function copyDirectory(sourceDir, destinationDir) {
  fs.mkdirSync(destinationDir, { recursive: true });
  const entries = fs.readdirSync(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const destinationPath = path.join(destinationDir, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(sourcePath, destinationPath);
      continue;
    }

    fs.copyFileSync(sourcePath, destinationPath);
  }
}

function testValidFixturePasses(tmpRoot) {
  const fixture = path.join(tmpRoot, 'valid');
  copyDirectory(path.join(fixturesRoot, 'valid'), fixture);

  const result = runHarness(repoRoot, ['--root', fixture]);
  assert(result.status === 0, 'Expected valid eval fixture to pass');
}

function testNegativeFixtureFails(tmpRoot) {
  const fixture = path.join(tmpRoot, 'negative');
  copyDirectory(path.join(fixturesRoot, 'negative'), fixture);

  const result = runHarness(repoRoot, ['--root', fixture]);
  assert(result.status !== 0, 'Expected negative eval fixture to fail');
  assert(result.output.includes('review-read-only'), 'Expected review read-only rule failure in output');
  assert(result.output.includes('command-routing-metadata'), 'Expected command routing rule failure in output');
}

function testFourSpaceNestedSkillBlockParsed(tmpRoot) {
  const fixture = path.join(tmpRoot, 'four-space-nested');
  const agentPath = path.join(fixture, '.opencode', 'agents', 'four-space.md');
  fs.mkdirSync(path.dirname(agentPath), { recursive: true });
  fs.writeFileSync(agentPath, [
    '---',
    'description: four-space permissions',
    'mode: subagent',
    'permission:',
    '    "*": "deny"',
    '    skill:',
    '        "*": "deny"',
    '        "ghost-skill": "allow"',
    '---',
    '',
    'Body.',
    '',
  ].join('\n'));

  const result = runHarness(repoRoot, ['--root', fixture]);
  assert(
    result.output.includes('Unknown allowed skill: ghost-skill'),
    'Expected 4-space nested skill block to be parsed, not silently skipped'
  );
}

// Same fail-closed rule as validate-agents.js.
function testMalformedFrontmatterFailsClosed(tmpRoot) {
  // [file, frontmatter lines, expected issue]. The old harness accepted cases
  // 2-5; the rest guard against regressing what it already caught.
  const deny = ['permission:', '  "*": "deny"'];
  const cases = [
    ['agents/inline-permission.md', ['---', 'permission: {}', '---'], /inline value \(fail-closed\)/],
    ['agents/duplicate-permission.md', ['---', ...deny, 'permission:', '  "*": "allow"', '---'], /duplicate 'permission' block/],
    ['agents/inline-skill.md', ['---', ...deny, '  skill: allow', '---'], /permission\.skill must be a single block mapping/],
    ['agents/duplicate-task.md', ['---', ...deny, '  task:', '    "*": "deny"', '  task:', '    "*": "allow"', '---'], /permission\.task must be a single block mapping/],
    ['commands/empty-description.md', ['---', 'description:', 'agent: review', 'subtask: true', '---'], /Missing required frontmatter field: description/],
    ['agents/unterminated-fence.md', ['---', ...deny], /missing frontmatter/],
    // A loader may end frontmatter at `---x`, hiding the deny block below it.
    ['agents/dash-line.md', ['---', 'description: x', '---x', ...deny, '---'], /missing frontmatter/],
    ['agents/quoted-comment.md', ['---', 'permission:', '  "*": "deny # x"', '---'], /must include "\*": "deny"/],
  ];
  for (const [file, lines, expected] of cases) {
    const fixture = path.join(tmpRoot, `malformed-${path.basename(file, '.md')}`);
    copyDirectory(path.join(fixturesRoot, 'valid'), fixture);
    fs.mkdirSync(path.join(fixture, '.opencode', path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(fixture, '.opencode', file), [...lines, ''].join('\n'));

    const result = runHarness(repoRoot, ['--root', fixture]);
    assert(result.status !== 0, `Expected malformed frontmatter (${file}) to fail the harness`);
    assert(expected.test(result.output), `Expected ${expected} for malformed frontmatter (${file})`);
  }
}

function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agents-opencode-eval-harness-'));

  try {
    console.log('Running agent eval harness tests...');
    testValidFixturePasses(tmpRoot);
    testNegativeFixtureFails(tmpRoot);
    testFourSpaceNestedSkillBlockParsed(tmpRoot);
    testMalformedFrontmatterFailsClosed(tmpRoot);
    console.log('✅ Agent eval harness tests passed');
  } catch (err) {
    console.error('❌ Agent eval harness tests failed');
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {
      // ignore cleanup failures
    }
  }
}

main();
