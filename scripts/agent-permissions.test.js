#!/usr/bin/env node
'use strict';

/**
 * Pack permission-policy checks for .opencode/agents/*.md.
 *
 * These assert the policy this pack ships (secret read-blocking and sample-file
 * allow ordering, skill access, deny ordering, last-match-wins resolution).
 * They do not exercise OpenCode itself: that needs a live host.
 */

const fs = require('fs');
const path = require('path');

const {
  frontmatterOf,
  analyzePermission,
  permissionChildBlock,
  parseMapEntries,
} = require('./lib/opencode-schema');

const repoRoot = path.resolve(__dirname, '..');
const agentsDir = path.join(repoRoot, '.opencode', 'agents');

const SECRET_READ_DENIES = ['.env', '.env.*', '.envrc', '.envrc.*'];
const SECRET_READ_ALLOW = '.env.example';
// Public sample files are safe to read. Each one present must come after the
// secret denies, because the last matching rule wins.
const SECRET_SAMPLE_ALLOWS = ['.env.example', '.env.sample', '.env.template', '.env.dist', '.env.defaults'];
const DENY_FAMILIES = [
  { label: 'rm -rf', pattern: /^rm -rf / },
  { label: 'force-push (--force)', pattern: /^git push\*--force\*$/ },
  { label: 'force-push (-f)', pattern: /^git push -f\*$/ },
  { label: 'force-push (* -f)', pattern: /^git push \* -f\*$/ },
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function loadAgents() {
  return fs.readdirSync(agentsDir)
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .map((file) => ({
      name: path.basename(file, '.md'),
      frontmatter: frontmatterOf(fs.readFileSync(path.join(agentsDir, file), 'utf8')),
    }));
}

function permissionBlockOf(agent) {
  assert(agent.frontmatter, `${agent.name}: missing frontmatter`);
  const analysis = analyzePermission(agent.frontmatter);
  assert(analysis.present && !analysis.inline, `${agent.name}: permission must be a block mapping`);
  return analysis.block;
}

// Nested permission child as a Map; null when the child is absent.
function childMap(agent, key) {
  const child = permissionChildBlock(permissionBlockOf(agent), key);
  if (!child) return null;
  assert(!child.inline, `${agent.name}: permission.${key} must be a nested mapping, not an inline value`);
  return parseMapEntries(child.block);
}

// Inline permission child value (e.g. `read: "allow"`); null when nested/absent.
function childValue(agent, key) {
  const block = permissionBlockOf(agent);
  const child = permissionChildBlock(block, key);
  if (!child || !child.inline) return null;
  const line = block.match(new RegExp(`^[ \\t]+["']?${key}["']?\\s*:\\s*([^\\s#]+)`, 'm'));
  return line ? line[1].replace(/^["']|["']$/g, '') : '';
}

function hasReadGrant(agent) {
  // childMap asserts on inline `read:` values, so no inline fallback is reachable.
  const map = childMap(agent, 'read');
  return map !== null && [...map.values()].includes('allow');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Index of the last `<name>$` entry with the given effect; -1 when absent.
function ruleIndex(entries, name, effect) {
  const suffix = new RegExp(`${escapeRegExp(name)}$`);
  let found = -1;
  entries.forEach(([pattern, decision], index) => {
    if (decision === effect && suffix.test(pattern)) found = index;
  });
  return found;
}

function testReadSecretDenies(agents) {
  const readers = agents.filter(hasReadGrant);
  assert(readers.length > 0, 'Expected at least one agent with read access');

  for (const agent of readers) {
    const entries = [...childMap(agent, 'read').entries()];
    for (const pattern of SECRET_READ_DENIES) {
      assert(
        ruleIndex(entries, pattern, 'deny') !== -1,
        `${agent.name}: read must deny "${pattern}" (e.g. "*.env": "deny")`
      );
    }

    const lastDeny = Math.max(...SECRET_READ_DENIES.map((pattern) => ruleIndex(entries, pattern, 'deny')));
    const example = ruleIndex(entries, SECRET_READ_ALLOW, 'allow');
    assert(example !== -1, `${agent.name}: read must allow "${SECRET_READ_ALLOW}"`);
    assert(
      example > lastDeny,
      `${agent.name}: "${SECRET_READ_ALLOW}" allow must come after the .env denies (last match wins)`
    );

    for (const pattern of SECRET_SAMPLE_ALLOWS) {
      const index = ruleIndex(entries, pattern, 'allow');
      if (index === -1) continue;
      assert(
        index > lastDeny,
        `${agent.name}: "${pattern}" allow must come after the .env denies (last match wins)`
      );
    }
  }
}

// Skill-free by design: researcher gathers evidence, gatekeeper runs on untrusted PRs.
const SKILL_FREE_AGENTS = new Set(['researcher', 'gatekeeper']);

function testSkillPolicy(agents) {
  for (const agent of agents) {
    if (SKILL_FREE_AGENTS.has(agent.name)) {
      assert(
        childMap(agent, 'skill') === null && childValue(agent, 'skill') === null,
        `${agent.name}: must not have permission.skill`
      );
      continue;
    }

    const map = childMap(agent, 'skill');
    assert(map, `${agent.name}: expected permission.skill`);
    assert(map.get('*') === 'allow', `${agent.name}: expected permission.skill "*": "allow"`);
  }
}

function testDenyOrdering(agents) {
  for (const agent of agents) {
    // `bash: "deny"` has no allowlist to order; only nested bash blocks matter.
    const child = permissionChildBlock(permissionBlockOf(agent), 'bash');
    if (!child || child.inline) continue;
    const entries = [...parseMapEntries(child.block).entries()];
    const lastAllow = entries.map(([, effect]) => effect).lastIndexOf('allow');
    assert(lastAllow !== -1, `${agent.name}: expected shell allow entries`);

    for (const { label, pattern } of DENY_FAMILIES) {
      assert(
        entries.some(([key, effect]) => effect === 'deny' && pattern.test(key)),
        `${agent.name}: missing a "${label}" deny entry`
      );
    }

    // Last match wins, so any deny placed before the last allow is dead.
    entries.forEach(([pattern, effect], index) => {
      if (effect !== 'deny') return;
      assert(index > lastAllow, `${agent.name}: deny "${pattern}" must come after the allows (last match wins)`);
    });
  }
}

// In CI the gatekeeper and every agent it can start read an untrusted diff, so
// none of them may run commands, reach the web, or start a built-in agent (built-ins
// such as explore keep their default shell and web access). A key the agent does not
// set falls back to its top-level "*" rule, and OpenCode allows by default.
const NETWORK_AND_SHELL = ['bash', 'webfetch', 'websearch', 'codesearch'];

function effective(agent, top, key) {
  if (top.has(key) && top.get(key) !== '') return { inline: top.get(key) };
  if (top.has(key)) return { map: childMap(agent, key) };
  return { inline: top.get('*') || 'allow' };
}

function checkGatekeeperReach(agents) {
  const byName = new Map(agents.map((agent) => [agent.name, agent]));
  const seen = new Set();
  const queue = ['gatekeeper'];
  while (queue.length) {
    const name = queue.shift();
    if (seen.has(name)) continue;
    seen.add(name);
    const agent = byName.get(name);
    assert(agent, `${name}: built-in agent reachable from gatekeeper; deny it in task`);
    const top = parseMapEntries(permissionBlockOf(agent));
    for (const key of NETWORK_AND_SHELL) {
      const rule = effective(agent, top, key);
      const fallthrough = top.get('*') || 'allow';
      const allowed = rule.map
        ? [...rule.map.values()].some((v) => v === 'allow' || v === 'ask')
          || (rule.map.get('*') || fallthrough) !== 'deny'
        : rule.inline !== 'deny';
      assert(!allowed, `${name}: reachable from gatekeeper, so "${key}" must be denied`);
    }
    const task = effective(agent, top, 'task');
    assert(task.map || task.inline === 'deny', `${name}: task must be denied or a nested allowlist`);
    if (task.map) {
      // Targets the allowlist does not name fall through to "*", then to the top level.
      const unlisted = task.map.get('*') || top.get('*') || 'allow';
      assert(unlisted === 'deny', `${name}: task must deny unlisted agents with "*": "deny"`);
    }
    for (const [target, effectValue] of task.map || []) {
      if (effectValue !== 'allow' && effectValue !== 'ask') continue;
      queue.push(target);
    }
  }
  assert(seen.has('review'), 'gatekeeper must be able to start review');
}

function testGatekeeperReachDeniesShellAndWeb(agents) {
  checkGatekeeperReach(agents);
  // The check must fail on each way back to a shell, for the expected reason.
  // Each swap must change the config, or the case would test nothing.
  const swap = (list, name, from, to) => list.map((a) => {
    if (a.name !== name) return a;
    assert(a.frontmatter.includes(from), `${name}: negative-case fixture text not found`);
    return { ...a, frontmatter: a.frontmatter.replace(from, () => to) };
  });
  // Remove gatekeeper's top-level "*" deny but keep every tool denied, so only
  // the task fall-through can fail.
  const noTopDeny = swap(agents, 'gatekeeper', '  "*": "deny"\n  read:',
    '  websearch: "deny"\n  codesearch: "deny"\n  read:');
  const cases = [
    ['explore allowed', 'built-in agent reachable',
      swap(agents, 'review', '  task:\n    "*": "deny"', '  task:\n    "*": "deny"\n    "explore": "allow"')],
    ['task wildcard', 'deny unlisted agents',
      swap(agents, 'review', '  task:\n    "*": "deny"', '  task:\n    "*": "allow"')],
    ['task allowlist with no "*" deny anywhere', 'deny unlisted agents',
      swap(noTopDeny, 'gatekeeper', '  task:\n    "*": "deny"\n', '  task:\n')],
    ['no top-level deny', 'must be denied',
      swap(agents, 'review', '  "*": "deny"\n  edit: "deny"\n  bash: "deny"\n', '  edit: "deny"\n')],
  ];
  for (const [label, expected, mutated] of cases) {
    let message = '';
    try { checkGatekeeperReach(mutated); } catch (err) { message = err.message; }
    assert(message.includes(expected), `gatekeeper reach check missed: ${label} (got "${message}")`);
  }
}

// Agents that read an untrusted diff in CI must not read git metadata, where a
// token can sit in .git/config. The denies must come after every read allow.
function testDiffReadersDenyGitMetadata(agents) {
  for (const name of ['gatekeeper', 'review']) {
    const agent = agents.find((a) => a.name === name);
    assert(agent, `${name}: agent missing`);
    const entries = [...childMap(agent, 'read').entries()];
    const lastAllow = Math.max(...entries.map(([, v], i) => (v === 'allow' ? i : -1)));
    for (const pattern of ['.git/*', '*/.git/*']) {
      // Exact match: ruleIndex matches by suffix, so ".git/*" would also find "*/.git/*".
      const index = entries.findIndex(([p, v]) => p === pattern && v === 'deny');
      assert(index !== -1, `${name}: read must deny "${pattern}"`);
      assert(index > lastAllow, `${name}: "${pattern}" deny must come after every read allow`);
    }
  }
}

function main() {
  try {
    console.log('Running agent permission tests...');
    const agents = loadAgents();
    testReadSecretDenies(agents);
    testSkillPolicy(agents);
    testDenyOrdering(agents);
    testGatekeeperReachDeniesShellAndWeb(agents);
    testDiffReadersDenyGitMetadata(agents);
    console.log('✅ Agent permission tests passed');
  } catch (err) {
    console.error('❌ Agent permission tests failed');
    console.error(err.message);
    process.exitCode = 1;
  }
}

main();
