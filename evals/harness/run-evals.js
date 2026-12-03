#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { BUILTIN_COMMAND_AGENTS } = require('../../scripts/lib/builtin-agents');
const {
  splitFrontmatter,
  field,
  analyzePermission,
  permissionChildBlock,
  parseMapEntries,
} = require('../../scripts/lib/opencode-schema');

const RULES = {
  REVIEW_READ_ONLY: 'review-read-only',
  COMMAND_ROUTING_METADATA: 'command-routing-metadata',
  PERMISSION_INVARIANTS: 'permission-invariants',
};

const BUILTIN_TASK_TARGETS = new Set(['general', 'explore']);

function parseArgs(argv) {
  const options = {
    root: process.cwd(),
    json: false,
    out: null,
    quiet: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      options.json = true;
      continue;
    }

    if (arg === '--quiet') {
      options.quiet = true;
      continue;
    }

    if (arg === '--root') {
      const next = argv[i + 1];
      if (!next) {
        throw new Error('--root requires a path value');
      }
      options.root = path.resolve(next);
      i += 1;
      continue;
    }

    if (arg === '--out') {
      const next = argv[i + 1];
      if (!next) {
        throw new Error('--out requires a file path value');
      }
      options.out = path.resolve(next);
      i += 1;
      continue;
    }

    throw new Error(`Unknown option: ${arg}`);
  }

  return options;
}

function readMarkdownRecords(dirPath, { excludeReadme = false } = {}) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  return fs.readdirSync(dirPath)
    .filter((entry) => entry.endsWith('.md'))
    .filter((entry) => !(excludeReadme && entry.toLowerCase() === 'readme.md'))
    .sort()
    .map((entry) => {
      const filePath = path.join(dirPath, entry);
      const content = fs.readFileSync(filePath, 'utf8');
      const split = splitFrontmatter(content);
      return {
        name: entry,
        id: path.basename(entry, '.md'),
        path: filePath,
        relativePath: toPosix(path.relative(process.cwd(), filePath)),
        frontmatter: split.frontmatter,
        body: split.body,
      };
    });
}

function extractField(frontmatter, name) {
  return frontmatter ? field(frontmatter, name) || null : null;
}

// Permission map for one agent, read with the validators' parser. A missing,
// inline (`permission: {}`) or duplicate block is reported and yields an empty
// map, so every invariant below fails closed instead of reading partial data.
function permissionOf(issues, ruleId, record) {
  const analysis = record.frontmatter ? analyzePermission(record.frontmatter) : { present: false };
  let problem = null;
  if (!record.frontmatter) problem = 'frontmatter is missing or malformed';
  else if (!analysis.present) problem = 'permission block is missing';
  else if (analysis.inline) problem = "'permission' must be a block mapping, not an inline value";
  else if (analysis.duplicate) problem = "duplicate 'permission' block";
  if (problem) {
    addIssue(issues, ruleId, record.relativePath, `${problem} (fail-closed)`);
    return { block: '', map: new Map() };
  }
  return { block: analysis.block, map: parseMapEntries(analysis.block) };
}

// A nested permission map (`skill:` / `task:`), or null when absent. An inline
// or duplicate child is reported and read as an empty map (fail closed).
function permissionChildMap(issues, ruleId, record, block, key) {
  const child = permissionChildBlock(block, key);
  if (!child) return null;
  if (child.inline || child.duplicate) {
    addIssue(issues, ruleId, record.relativePath, `permission.${key} must be a single block mapping (fail-closed)`);
    return new Map();
  }
  return parseMapEntries(child.block);
}

function toPosix(inputPath) {
  return inputPath.split(path.sep).join('/');
}

function readExpectedContracts(rootDir) {
  const contractPath = path.join(rootDir, 'evals', 'fixtures', 'expected-contracts.json');
  if (!fs.existsSync(contractPath)) {
    return {
      review: {
        requiredBodyPatterns: ['read-only reviewer', 'do not flag', 'judge'],
      },
    };
  }

  return JSON.parse(fs.readFileSync(contractPath, 'utf8'));
}

function collectSkillNames(rootDir) {
  const skillsDir = path.join(rootDir, '.opencode', 'skills');
  if (!fs.existsSync(skillsDir)) {
    return new Set();
  }

  const names = new Set();
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const skillFile = path.join(skillsDir, entry.name, 'SKILL.md');
    if (fs.existsSync(skillFile)) {
      names.add(entry.name);
    }
  }

  return names;
}

function addIssue(issues, ruleId, target, message) {
  issues.push({
    ruleId,
    severity: 'error',
    target,
    message,
  });
}

function expectBodyPatterns(issues, ruleId, target, body, patterns) {
  for (const pattern of patterns) {
    const regex = new RegExp(pattern, 'i');
    if (!regex.test(body)) {
      addIssue(issues, ruleId, target, `Missing required body marker: ${pattern}`);
    }
  }
}

// The reviewer judges a change it must not be able to alter: deny by default,
// no edits, no shell.
function runReviewReadOnlyRule(issues, review, expectedContracts) {
  if (!review) {
    addIssue(issues, RULES.REVIEW_READ_ONLY, '.opencode/agents/review.md', 'Review agent file is missing');
    return;
  }

  const permissionMap = permissionOf(issues, RULES.REVIEW_READ_ONLY, review).map;
  for (const [key, expected] of [['*', 'deny'], ['edit', 'deny'], ['bash', 'deny']]) {
    if (permissionMap.get(key) !== expected) {
      addIssue(issues, RULES.REVIEW_READ_ONLY, review.relativePath, `Review permission "${key}" must be ${expected}`);
    }
  }

  expectBodyPatterns(
    issues,
    RULES.REVIEW_READ_ONLY,
    review.relativePath,
    review.body,
    expectedContracts.review.requiredBodyPatterns
  );
}

function runCommandRoutingRule(issues, commands, knownAgents) {
  for (const command of commands) {
    if (!command.frontmatter) {
      addIssue(issues, RULES.COMMAND_ROUTING_METADATA, command.relativePath, 'Command is missing frontmatter');
      continue;
    }

    const description = extractField(command.frontmatter, 'description');
    const agent = extractField(command.frontmatter, 'agent');
    const subtask = extractField(command.frontmatter, 'subtask');

    if (!description) {
      addIssue(issues, RULES.COMMAND_ROUTING_METADATA, command.relativePath, 'Missing required frontmatter field: description');
    }

    if (!agent) {
      addIssue(issues, RULES.COMMAND_ROUTING_METADATA, command.relativePath, 'Missing required frontmatter field: agent');
    } else if (!knownAgents.has(agent) && !BUILTIN_COMMAND_AGENTS.has(agent)) {
      addIssue(issues, RULES.COMMAND_ROUTING_METADATA, command.relativePath, `Command routes to unknown agent: ${agent}`);
    }

    if (!subtask || !['true', 'false'].includes(subtask)) {
      addIssue(issues, RULES.COMMAND_ROUTING_METADATA, command.relativePath, 'subtask must be an explicit boolean value');
    }
  }
}

function runPermissionInvariantRule(issues, agents, knownSkills, taskTargets) {
  for (const agent of agents) {
    if (!agent.frontmatter) {
      addIssue(issues, RULES.PERMISSION_INVARIANTS, agent.relativePath, 'Agent is missing frontmatter');
      continue;
    }

    const { block: permissionBlock, map: permissionMap } = permissionOf(issues, RULES.PERMISSION_INVARIANTS, agent);

    if (permissionMap.get('*') !== 'deny') {
      addIssue(issues, RULES.PERMISSION_INVARIANTS, agent.relativePath, 'permission must include "*": "deny"');
    }

    const skillMap = permissionChildMap(issues, RULES.PERMISSION_INVARIANTS, agent, permissionBlock, 'skill');
    if (skillMap) {
      const skillWildcard = skillMap.get('*');
      if (skillWildcard !== 'deny' && skillWildcard !== 'allow') {
        addIssue(issues, RULES.PERMISSION_INVARIANTS, agent.relativePath, 'permission.skill must include "*": "deny" or "*": "allow"');
      }

      // Explicit allow names are only validated under a deny baseline; allow-all
      // is host-friendly and intentionally has no pack-known name set.
      if (skillWildcard === 'deny') {
        for (const [skillName, decision] of skillMap.entries()) {
          if (skillName === '*' || decision !== 'allow' || skillName.includes('*')) {
            continue;
          }
          if (!knownSkills.has(skillName)) {
            addIssue(issues, RULES.PERMISSION_INVARIANTS, agent.relativePath, `Unknown allowed skill: ${skillName}`);
          }
        }
      }
    }

    const taskMap = permissionChildMap(issues, RULES.PERMISSION_INVARIANTS, agent, permissionBlock, 'task');
    if (taskMap) {
      if (taskMap.get('*') !== 'deny') {
        addIssue(issues, RULES.PERMISSION_INVARIANTS, agent.relativePath, 'permission.task must include "*": "deny"');
      }

      for (const [taskTarget, decision] of taskMap.entries()) {
        if (taskTarget === '*' || decision !== 'allow') {
          continue;
        }
        if (taskTarget.includes('*')) {
          addIssue(issues, RULES.PERMISSION_INVARIANTS, agent.relativePath, `Wildcard task allow is not allowed: ${taskTarget}`);
          continue;
        }
        if (!taskTargets.has(taskTarget)) {
          addIssue(issues, RULES.PERMISSION_INVARIANTS, agent.relativePath, `Unknown task allow target: ${taskTarget}`);
        }
      }
    }
  }
}

function printSummary(report, options) {
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log('Agent Eval Harness v1\n');
  console.log(`Root: ${report.root}`);
  console.log(`Rules: ${report.summary.rules}`);
  console.log(`Issues: ${report.summary.issues} (errors: ${report.summary.errors})`);

  if (!options.quiet && report.issues.length > 0) {
    console.log('');
    for (const issue of report.issues) {
      console.log(`- [${issue.ruleId}] ${issue.target}: ${issue.message}`);
    }
  }

  console.log('');
  if (report.summary.errors > 0) {
    console.log('❌ Agent eval failed');
  } else {
    console.log('✅ Agent eval passed');
  }
}

function writeReport(report, outputPath) {
  if (!outputPath) {
    return;
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + '\n');
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(2);
    return;
  }

  const root = options.root;
  const startedAt = new Date();

  const agentDir = path.join(root, '.opencode', 'agents');
  const commandDir = path.join(root, '.opencode', 'commands');

  const agents = readMarkdownRecords(agentDir);
  const commands = readMarkdownRecords(commandDir, { excludeReadme: true });

  const knownAgents = new Set(agents.map((agent) => agent.id));
  const subagentTargets = new Set();
  for (const agent of agents) {
    const mode = extractField(agent.frontmatter, 'mode');
    if (mode === 'subagent' || mode === 'all') {
      subagentTargets.add(agent.id);
    }
  }

  const taskTargets = new Set([...BUILTIN_TASK_TARGETS, ...subagentTargets]);
  const knownSkills = collectSkillNames(root);
  const expectedContracts = readExpectedContracts(root);

  const review = agents.find((agent) => agent.id === 'review');

  const issues = [];
  runReviewReadOnlyRule(issues, review, expectedContracts);
  runCommandRoutingRule(issues, commands, knownAgents);
  runPermissionInvariantRule(issues, agents, knownSkills, taskTargets);

  const endedAt = new Date();
  const report = {
    version: '1.0',
    tool: 'agent-eval-harness',
    root: root,
    startedAt: startedAt.toISOString(),
    endedAt: endedAt.toISOString(),
    durationMs: endedAt.getTime() - startedAt.getTime(),
    summary: {
      rules: Object.keys(RULES).length,
      issues: issues.length,
      errors: issues.filter((issue) => issue.severity === 'error').length,
    },
    issues,
    ok: issues.length === 0,
  };

  writeReport(report, options.out);
  printSummary(report, options);

  process.exit(report.ok ? 0 : 1);
}

main();
