#!/usr/bin/env node
'use strict';

// Lint the CI templates users copy into their repositories:
// - templates/ci/*.yml with actionlint (which runs shellcheck on `run:` blocks);
// - fenced sh/bash snippets in templates/ci/README.md with shellcheck, or `bash -n`
//   when shellcheck is missing.
// Locally, a missing tool is a warning and that part is skipped. With --require-tools
// (CI), a missing tool is a failure.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATE_DIR = path.join(ROOT, 'templates', 'ci');
const SHELL_LANGS = new Set(['sh', 'bash', 'shell']);

function hasTool(command, args = ['--version']) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  return !result.error && result.status === 0;
}

// On Windows, `bash` on PATH is often the WSL launcher, which may have no distro.
// Prefer Git Bash there.
function findBash() {
  const candidates = process.platform === 'win32'
    ? [
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'bin', 'bash.exe'),
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Git', 'bin', 'bash.exe'),
    ]
    : ['bash'];
  return candidates.find((c) => (path.isAbsolute(c) ? fs.existsSync(c) : true) && hasTool(c)) || null;
}

function detectTools() {
  return {
    actionlint: hasTool('actionlint', ['-version']) ? 'actionlint' : null,
    shellcheck: hasTool('shellcheck') ? 'shellcheck' : null,
    bash: findBash(),
  };
}

// Returns [{ lang, line, code }] for each fenced sh/bash/shell block. Handles fences
// indented inside list items by stripping the fence's own indent from each line.
function extractShellSnippets(markdown) {
  const lines = markdown.split(/\r?\n/);
  const snippets = [];
  for (let i = 0; i < lines.length; i += 1) {
    const open = /^(\s*)(`{3,}|~{3,})\s*([\w-]*)/.exec(lines[i]);
    if (!open) continue;
    const [, indent, fence, lang] = open;
    const body = [];
    let j = i + 1;
    for (; j < lines.length; j += 1) {
      const trimmed = lines[j].trim();
      if (trimmed.startsWith(fence[0].repeat(fence.length)) && /^[`~]+$/.test(trimmed)) break;
      body.push(lines[j].startsWith(indent) ? lines[j].slice(indent.length) : lines[j].trimStart());
    }
    if (SHELL_LANGS.has(lang.toLowerCase())) {
      snippets.push({ lang: lang.toLowerCase(), line: i + 1, code: `${body.join('\n')}\n` });
    }
    i = j;
  }
  return snippets;
}

function runOnSnippet(tools, snippet) {
  if (tools.shellcheck) {
    const dialect = snippet.lang === 'bash' ? 'bash' : 'sh';
    const r = spawnSync(tools.shellcheck, ['-s', dialect, '-S', 'warning', '-'], {
      input: snippet.code,
      encoding: 'utf8',
    });
    return { tool: 'shellcheck', ok: r.status === 0, output: `${r.stdout || ''}${r.stderr || ''}`.trim() };
  }
  if (tools.bash) {
    const r = spawnSync(tools.bash, ['-n'], { input: snippet.code, encoding: 'utf8' });
    return { tool: 'bash -n', ok: r.status === 0, output: `${r.stdout || ''}${r.stderr || ''}`.trim() };
  }
  return null;
}

function lintReadme(file, tools) {
  const errors = [];
  const warnings = [];
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const snippets = extractShellSnippets(fs.readFileSync(file, 'utf8'));
  for (const snippet of snippets) {
    const result = runOnSnippet(tools, snippet);
    if (!result) {
      warnings.push(`${rel}:${snippet.line}: neither shellcheck nor bash found; snippet not checked`);
      continue;
    }
    if (!result.ok) errors.push(`${rel}:${snippet.line}: ${result.tool} failed\n${result.output}`);
  }
  return { errors, warnings, checked: snippets.length };
}

function lintWorkflows(files, tools) {
  const errors = [];
  const warnings = [];
  if (files.length === 0) return { errors, warnings };
  if (!tools.actionlint) {
    warnings.push('actionlint not found; templates/ci/*.yml not linted (CI runs it)');
    return { errors, warnings };
  }
  if (!tools.shellcheck) {
    warnings.push('shellcheck not found; actionlint will not check `run:` blocks');
  }
  const r = spawnSync(tools.actionlint, ['-no-color', ...files], { cwd: ROOT, encoding: 'utf8' });
  if (r.error) {
    errors.push(`actionlint could not run: ${r.error.message}`);
  } else if (r.status !== 0) {
    errors.push(`actionlint failed\n${r.stdout || ''}${r.stderr || ''}`.trim());
  }
  return { errors, warnings };
}

function validate({ dir = TEMPLATE_DIR, tools = detectTools(), requireTools = false } = {}) {
  const errors = [];
  const warnings = [];
  if (requireTools) {
    for (const name of ['actionlint', 'shellcheck']) {
      if (!tools[name]) errors.push(`${name} is required (--require-tools) but was not found on PATH`);
    }
  }
  const workflows = fs.readdirSync(dir)
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => path.join(dir, f));
  const wf = lintWorkflows(workflows, tools);
  errors.push(...wf.errors);
  warnings.push(...wf.warnings);

  const readme = path.join(dir, 'README.md');
  if (fs.existsSync(readme)) {
    const md = lintReadme(readme, tools);
    errors.push(...md.errors);
    warnings.push(...md.warnings);
  }
  return { errors, warnings: requireTools ? [] : warnings };
}

function main() {
  const requireTools = process.argv.includes('--require-tools');
  const { errors, warnings } = validate({ requireTools });
  for (const w of warnings) console.warn(`⚠️  ${w}`);
  if (errors.length > 0) {
    console.error('❌ CI template lint failed:');
    for (const e of errors) console.error(`- ${e}`);
    process.exitCode = 1;
    return;
  }
  console.log('✅ CI templates lint clean');
}

if (require.main === module) main();

module.exports = { extractShellSnippets, detectTools, findBash, validate };
