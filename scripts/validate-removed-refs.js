#!/usr/bin/env node
'use strict';

// Fails when a shipped file or doc page mentions a removed agent, command, or
// skill as if it still existed. History files (changelog, milestones,
// deprecations, plans, handoffs) are exempt. Added in 5.0 after two review-gate
// rounds where every requirements-lens finding was a stale reference that a
// script could have caught.

const fs = require('fs');
const path = require('path');

// Names that are still live under another kind are left out: `security-audit`
// is a command, `ux-responsive` is a review lens, `blogger` is a skill.
const REMOVED = {
  agents: ['orchestrator', 'codebase', 'planner', 'em-advisor', 'legal-advisor'],
  commands: ['plan-project', 'execution-loop', 'stop-loop', 'checkpoint', 'retro', 'generate-tests',
    'refactor-plan', 'api-docs', 'architecture-decision', 'create-readme', '1-on-1-prep', 'legal-review'],
  skills: ['dotnet', 'python', 'typescript', 'flutter', 'go', 'java-spring', 'node-express', 'react-next',
    'ruby-rails', 'rust', 'sql-migrations', 'refactoring', 'adr', 'api-documentation', 'project-bootstrap',
    'codebase-discovery', 'legal-advisor'],
};

const SCAN = ['.opencode', 'site/src/content/docs', 'site/public/llms.txt', 'evals', 'templates', 'adapters',
  'README.md', 'AGENTS.md', 'CONTRIBUTING.md', 'THIRD_PARTY_NOTICES.md'];
const EXEMPT = [/^evals\/(reports|transcripts)\//, /(^|\/)deprecation(-migration)?\.md$/, /\.backups\//];
const EXTENSIONS = new Set(['.md', '.mdx', '.txt', '.json', '.yml', '.yaml', '.mjs', '.js', '.ts', '.sh']);

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function patterns() {
  const out = [];
  for (const name of REMOVED.agents) {
    out.push([`agent ${name}`, new RegExp(`@${esc(name)}\\b|\`${esc(name)}\`|agents/${esc(name)}\\.md`)]);
  }
  out.push(['agent docs', /@docs\b|agents\/docs\.md/]);
  for (const name of REMOVED.commands) {
    out.push([`command /${name}`, new RegExp(`(^|[\\s\`(])/${esc(name)}\\b|commands/${esc(name)}\\.md`)]);
  }
  for (const name of REMOVED.skills) {
    out.push([`skill ${name}`, new RegExp(`\`${esc(name)}\`(?! (test|run|build|mod|vet|fmt))|skills/${esc(name)}\\b`)]);
  }
  return out;
}

function walk(root, rel, files) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) return;
  const stat = fs.statSync(abs);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(abs)) {
      if (entry === 'node_modules') continue;
      walk(root, path.posix.join(rel, entry), files);
    }
  } else if (EXTENSIONS.has(path.extname(rel)) && !EXEMPT.some((re) => re.test(rel))) {
    files.push(rel);
  }
}

function findStaleRefs(root) {
  const files = [];
  for (const rel of SCAN) walk(root, rel, files);
  const rules = patterns();
  const hits = [];
  for (const rel of files) {
    const lines = fs.readFileSync(path.join(root, rel), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      for (const [label, re] of rules) {
        if (re.test(line)) hits.push(`${rel}:${i + 1} ${label}: ${line.trim().slice(0, 120)}`);
      }
    });
  }
  return hits;
}

if (require.main === module) {
  const hits = findStaleRefs(process.cwd());
  if (hits.length) {
    console.error(`❌ ${hits.length} reference(s) to removed components:`);
    for (const h of hits) console.error(`  - ${h}`);
    process.exit(1);
  }
  console.log('✅ No references to removed agents, commands, or skills');
}

module.exports = { findStaleRefs, REMOVED };
