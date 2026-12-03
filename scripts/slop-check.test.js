#!/usr/bin/env node
'use strict';

// Tests for the blogger skill's slop-check.mjs: hits, curly apostrophes,
// fence handling, and the 0 / 1 / 2 exit-code contract.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const script = path.join(process.cwd(), '.opencode', 'skills', 'blogger', 'scripts', 'slop-check.mjs');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function run(dir, name, text) {
  const file = path.join(dir, name);
  if (text !== undefined) fs.writeFileSync(file, text);
  const r = spawnSync(process.execPath, [script, file], { encoding: 'utf8' });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slop-check-'));
  try {
    console.log('Running slop-check tests...');

    const clean = run(dir, 'clean.md', 'A plain sentence with a number: 42.\n');
    assert(clean.status === 0, `clean draft should exit 0:\n${clean.out}`);

    const curly = run(dir, 'curly.md', 'In today\u2019s fast-paced world, it\u2019s no secret that we unlocked it.\n');
    assert(curly.status === 1, `curly-apostrophe draft should exit 1:\n${curly.out}`);
    for (const rule of ['throat-clearing', 'inflated word']) {
      assert(curly.out.includes(rule), `expected a '${rule}' hit:\n${curly.out}`);
    }
    assert((curly.out.match(/throat-clearing/g) || []).length === 2, `expected two throat-clearing hits:\n${curly.out}`);

    const fences = run(dir, 'fences.md', [
      '~~~',
      '```',
      'delve inside the tilde block',
      '~~~',
      'we delve after the block',
      '    ```',
      'elevating text after an indented pseudo-fence',
      '',
    ].join('\n'));
    assert(fences.status === 1, `fenced draft should exit 1:\n${fences.out}`);
    assert(!fences.out.includes(':3:'), `text inside a ~~~ block must be skipped:\n${fences.out}`);
    assert(fences.out.includes(':5:'), `text after the closing ~~~ must be checked:\n${fences.out}`);
    assert(fences.out.includes(':7:'), `a 4-space-indented backtick line is not a fence:\n${fences.out}`);

    const info = run(dir, 'info.md', ['```', '```js', 'delve hidden', '```', 'we delve after', ''].join('\n'));
    assert(!info.out.includes(':3:'), `a fence line with an info string must not close the block:\n${info.out}`);
    assert(info.out.includes(':5:'), `text after the real closing fence must be checked:\n${info.out}`);

    const missing = run(dir, 'does-not-exist.md');
    assert(missing.status === 2, `unreadable file should exit 2, got ${missing.status}:\n${missing.out}`);

    console.log('✅ slop-check tests passed');
  } catch (err) {
    console.error('❌ slop-check tests failed');
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main();
