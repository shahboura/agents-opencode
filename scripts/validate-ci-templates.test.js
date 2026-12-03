#!/usr/bin/env node
'use strict';

// Tests for validate-ci-templates.js. Checks that need a real linter skip with a
// notice when the tool is missing; pass --require-tools (CI) to make them fail instead.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { extractShellSnippets, detectTools, validate } = require('./validate-ci-templates.js');

const requireTools = process.argv.includes('--require-tools');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const BROKEN_SNIPPET = [
  '# CI',
  '',
  '- **Tighten:** replace the block with:',
  '',
  '  ```sh',
  '  if grep -q x .gate/outcome.txt',
  '    || grep -q y .gate/outcome.txt; then',
  '    exit 1',
  '  fi',
  '  ```',
  '',
].join('\n');

const GOOD_SNIPPET = BROKEN_SNIPPET.replace("txt\n    ||", 'txt \\\n    ||');

const BROKEN_WORKFLOW = [
  'name: broken',
  'on: push',
  'jobs:',
  '  a:',
  '    runs-on: ubuntu-latest',
  '    steps:',
  '      - run: |',
  '          if [ -f x ]; then',
  '            echo "unterminated',
  '',
].join('\n');

function withDir(files, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-templates-'));
  try {
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function skipOrFail(what) {
  if (requireTools) throw new Error(`${what}: tool missing and --require-tools set`);
  console.log(`⚠️  skipped: ${what} (tool not installed)`);
}

function main() {
  try {
    console.log('Running CI template lint tests...');
    const tools = detectTools();

    // Extraction: indented fences are dedented; non-shell fences are ignored.
    const snippets = extractShellSnippets(`${BROKEN_SNIPPET}\n\`\`\`yaml\nrun: x\n\`\`\`\n\`\`\`bash\necho hi\n\`\`\`\n`);
    assert(snippets.length === 2, `expected 2 shell snippets, got ${snippets.length}`);
    assert(snippets[0].line === 5 && snippets[0].code.startsWith('if grep'), 'indented snippet must be dedented');
    assert(snippets[1].lang === 'bash', 'bash fence must be kept');

    // Missing tools: a warning locally, an error with requireTools.
    const none = { actionlint: null, shellcheck: null, bash: null };
    withDir({ 'README.md': BROKEN_SNIPPET, 'x.yml': BROKEN_WORKFLOW }, (dir) => {
      const local = validate({ dir, tools: none });
      assert(local.errors.length === 0, `missing tools must not fail locally: ${local.errors.join('; ')}`);
      assert(local.warnings.some((w) => w.includes('actionlint')), 'missing actionlint must warn');
      assert(local.warnings.some((w) => w.includes('snippet not checked')), 'unchecked snippet must warn');
      const ci = validate({ dir, tools: none, requireTools: true });
      assert(ci.errors.some((e) => e.includes('actionlint is required')), 'CI must fail without actionlint');
      assert(ci.errors.some((e) => e.includes('shellcheck is required')), 'CI must fail without shellcheck');
    });

    // A broken README snippet fails; the fixed one passes. Uses shellcheck or bash -n.
    const snippetTools = { ...tools, actionlint: null };
    if (snippetTools.shellcheck || snippetTools.bash) {
      for (const only of [{}, { shellcheck: null }]) {
        const t = { ...snippetTools, ...only };
        if (!t.shellcheck && !t.bash) continue;
        const label = t.shellcheck ? 'shellcheck' : 'bash -n';
        withDir({ 'README.md': BROKEN_SNIPPET }, (dir) => {
          const r = validate({ dir, tools: t });
          assert(r.errors.some((e) => e.includes('README.md:5')), `${label}: broken snippet must fail, got ${JSON.stringify(r)}`);
        });
        withDir({ 'README.md': GOOD_SNIPPET }, (dir) => {
          const r = validate({ dir, tools: t });
          assert(r.errors.length === 0, `${label}: fixed snippet must pass: ${r.errors.join('; ')}`);
        });
      }
    } else {
      skipOrFail('broken README snippet fails');
    }

    // A broken run: block fails actionlint (it needs shellcheck to parse run: blocks).
    if (tools.actionlint && tools.shellcheck) {
      withDir({ 'x.yml': BROKEN_WORKFLOW }, (dir) => {
        const r = validate({ dir, tools });
        // The failure must come from shellcheck inside actionlint, not a spawn error
        // or an unrelated actionlint rule.
        assert(
          r.errors.some((e) => e.startsWith('actionlint failed') && /shellcheck|SC1\d{3}/i.test(e)),
          `broken run: block must fail through shellcheck: ${JSON.stringify(r)}`
        );
      });
    } else {
      skipOrFail('broken run: block fails actionlint');
    }

    console.log('✅ CI template lint tests passed');
  } catch (err) {
    console.error('❌ CI template lint tests failed');
    console.error(err.message);
    process.exitCode = 1;
  }
}

main();
