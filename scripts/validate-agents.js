#!/usr/bin/env node
'use strict';

/**
 * Agent Configuration Validator
 * Validates OpenCode agent .md files in .opencode/agents/
 */

const fs = require('fs');
const path = require('path');
const { BUILTIN_COMMAND_AGENTS } = require('./lib/builtin-agents');

// Colors for output (matches install.js pattern)
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  reset: '\x1b[0m',
};

function log(color, message) {
  console.log(`${color}${message}${colors.reset}`);
}

const {
  KNOWN_PERMISSION_KEYS,
  frontmatterOf,
  field,
  analyzePermission,
  permissionKeys,
  permissionChildBlock,
  parseMapEntries,
  getKnownSkills,
} = require('./lib/opencode-schema');

function permissionChildBlockOf(frontmatter, key) {
  const analysis = analyzePermission(frontmatter);
  if (!analysis.present) return null;
  if (analysis.inline) return { present: true, inline: true, block: '' };
  return permissionChildBlock(analysis.block, key);
}

function validatePermissionKeys(record, errors) {
  const analysis = analyzePermission(record.frontmatter);
  if (!analysis.present || analysis.inline) return;

  for (const key of permissionKeys(analysis.block)) {
    if (key === '*' || KNOWN_PERMISSION_KEYS.has(key)) continue;
    errors.push(
      `${record.name}: permission key '${key}' is not a recognized permission. ` +
      'Command or path patterns must be nested under the relevant permission ' +
      '(for example: bash: { "*": "ask", "rm -rf *": "deny" }).'
    );
  }
}

// Broad `read` grants must carry explicit secret-file denies (fail-closed):
// granting everything or allowing inline exposes credentials. A path-scoped
// allow (`docs/**`) exposes nothing extra, so it needs no denies.
const READ_SECRET_DENIES = ['.env', '.env.*', '.envrc', '.envrc.*'];
const BROAD_READ_GRANTS = ['*', '**'];

function readPermissionOf(frontmatter) {
  const analysis = analyzePermission(frontmatter);
  if (!analysis.present || analysis.inline) return null;
  const child = permissionChildBlock(analysis.block, 'read');
  if (!child) return null;
  if (!child.inline) return { entries: parseMapEntries(child.block), duplicate: child.duplicate };

  const line = analysis.block.match(/^[ \t]+["']?read["']?\s*:\s*([^\s#]+)/m);
  return { decision: line ? line[1].replace(/^["']|["']$/g, '') : '', duplicate: child.duplicate };
}

// Entries whose pattern names a secret family by suffix: `.env`, `*.env`,
// `**/.env` all end with `.env`; `.env.example` does not (it is its own rule).
function secretFamilyEntries(entries, name) {
  if (!entries) return [];
  const suffix = new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
  return [...entries.entries()].filter(([pattern]) => suffix.test(pattern));
}

function validateReadSecretDenies(frontmatter, name, errors) {
  const read = readPermissionOf(frontmatter);
  if (!read) return;

  if (read.duplicate) {
    errors.push(`${name}: duplicate 'permission.read' block (fail-closed)`);
    return;
  }

  const grants = read.entries
    ? BROAD_READ_GRANTS.some((pattern) => read.entries.get(pattern) === 'allow')
    : read.decision === 'allow';
  if (!grants) return;

  const missing = READ_SECRET_DENIES.filter(
    (pattern) => !secretFamilyEntries(read.entries, pattern).some(([, effect]) => effect === 'deny')
  );
  if (missing.length > 0) {
    errors.push(
      `${name}: read access without ${missing.map((pattern) => `"${pattern}": "deny"`).join(' and ')} ` +
      '(fail-closed: `.env` and `.envrc` files hold secrets). Use a nested mapping: ' +
      'read: { "*": "allow", "*.env": "deny", "*.env.*": "deny", "*.envrc": "deny", ' +
      '"*.env.example": "allow" }.'
    );
    return;
  }

  // Last match wins: a later allow in the same family re-exposes the secrets.
  const reexposed = READ_SECRET_DENIES.filter((pattern) => {
    const family = secretFamilyEntries(read.entries, pattern);
    return family.length > 0 && family[family.length - 1][1] !== 'deny';
  });
  if (reexposed.length > 0) {
    errors.push(
      `${name}: the last matching ${reexposed.map((pattern) => `"${pattern}"`).join(' and ')} ` +
      'entry must be "deny" (last match wins; a later allow re-exposes secrets).'
    );
  }
}

function resolveAgentDirectory(repoRoot) {
  const agentDir = path.join(repoRoot, '.opencode', 'agents');
  if (fs.existsSync(agentDir)) {
    return { dir: agentDir };
  }

  return { dir: null };
}

function loadAgentRecords(agentFiles, errors) {
  const records = [];

  for (const file of agentFiles) {
    let content;
    try {
      content = fs.readFileSync(file.fullPath, 'utf8');
    } catch (err) {
      errors.push(`${file.name}: Failed to read file - ${err.message}`);
      continue;
    }

    const frontmatter = frontmatterOf(content);
    if (!frontmatter) {
      errors.push(`${file.name}: Missing frontmatter (---...---)`);
      records.push({
        ...file,
        content,
        frontmatter: null,
        body: getBody(content),
      });
      continue;
    }

    records.push({
      ...file,
      content,
      frontmatter,
      body: getBody(content),
    });
  }

  return records;
}

function getBody(content) {
  return content.replace(/^---\s*\n[\s\S]+?\n---\s*\n?/, '');
}

function validateCommands(errors, warnings, knownAgents) {
  const commandsDir = path.join(process.cwd(), '.opencode', 'commands');
  if (!fs.existsSync(commandsDir)) {
    warnings.push('No commands directory found (.opencode/commands)');
    return;
  }

  const commandFiles = fs.readdirSync(commandsDir)
    .filter(f => f.endsWith('.md') && f !== 'README.md')
    .map(f => ({ name: f, fullPath: path.join(commandsDir, f) }));

  for (const file of commandFiles) {
    let content;
    try {
      content = fs.readFileSync(file.fullPath, 'utf8');
    } catch (err) {
      errors.push(`.opencode/commands/${file.name}: Failed to read file - ${err.message}`);
      continue;
    }

    const frontmatter = frontmatterOf(content);
    if (!frontmatter) {
      errors.push(`.opencode/commands/${file.name}: Missing frontmatter (---...---)`);
      continue;
    }

    const body = getBody(content);

    if (!field(frontmatter, 'description')) {
      errors.push(`.opencode/commands/${file.name}: Missing required field 'description'`);
    }
    if (!field(frontmatter, 'agent')) {
      errors.push(`.opencode/commands/${file.name}: Missing required field 'agent'`);
    }
    if (field(frontmatter, 'subtask') === null) {
      warnings.push(`.opencode/commands/${file.name}: Missing recommended field 'subtask'`);
    }

    const targetAgent = field(frontmatter, 'agent');
    if (targetAgent && !knownAgents.has(targetAgent) && !BUILTIN_COMMAND_AGENTS.has(targetAgent)) {
      errors.push(`.opencode/commands/${file.name}: Unknown agent '${targetAgent}' (known: ${[...knownAgents].join(', ')})`);
    }

    const bodyLines = body.split('\n').filter(l => l.trim().length > 0);
    if (bodyLines.length <= 1) {
      warnings.push(`.opencode/commands/${file.name}: Command body is trivial (<= 1 non-empty line)`);
    }
  }
}

function main() {
  const errors = [];
  const warnings = [];
  const { dir: agentDir } = resolveAgentDirectory(process.cwd());
  const knownSkills = getKnownSkills();

  log(colors.cyan, 'Validating Agent Configurations...');

  // Check agent directory exists
  if (!agentDir) {
    log(colors.red, 'ERROR: No agent directory found (.opencode/agents)');
    process.exit(1);
  }

  log(colors.green, 'Found OpenCode agents directory');
  if (knownSkills.size > 0) {
    log(colors.green, `Discovered ${knownSkills.size} project skills`);
  } else {
    warnings.push('No skills discovered in .opencode/skills (skill allowlist name validation skipped)');
  }

  // Find agent .md files, excluding README.md
  let agentFiles;
  try {
    agentFiles = fs.readdirSync(agentDir)
      .filter(f => f.endsWith('.md') && f !== 'README.md')
      .map(f => ({ name: f, fullPath: path.join(agentDir, f) }));
  } catch (err) {
    log(colors.red, `ERROR: Failed to read agent directory - ${err.message}`);
    process.exit(1);
  }

  if (agentFiles.length === 0) {
    log(colors.red, 'ERROR: No agent files found');
    process.exit(1);
  }

  const knownAgents = new Set(agentFiles.map(f => path.basename(f.name, '.md')));
  const agentRecords = loadAgentRecords(agentFiles, errors);

  const knownAgentModes = new Map();
  for (const record of agentRecords) {
    if (!record.frontmatter) continue;
    const modeMatch = record.frontmatter.match(/^(?!\s*#)\s*mode\s*:\s*(.+)$/m);
    if (!modeMatch) continue;
    knownAgentModes.set(path.basename(record.name, '.md'), modeMatch[1].trim());
  }

  const builtinTaskSubagents = new Set(['general', 'explore']);
  const knownTaskSubagents = new Set([...builtinTaskSubagents]);
  for (const [agentName, mode] of knownAgentModes.entries()) {
    if (mode === 'subagent' || mode === 'all') {
      knownTaskSubagents.add(agentName);
    }
  }

  log(colors.green, `Found ${agentFiles.length} agent files\n`);

  const requiredFields = ['description', 'mode'];
  const validModes = ['primary', 'subagent', 'all'];

  for (const record of agentRecords) {
    const file = { name: record.name, fullPath: record.fullPath };
    log(colors.yellow, `Validating: ${file.name}`);

    if (!record.frontmatter) {
      continue;
    }

    const frontmatter = record.frontmatter;

    // Check required fields (anchored to reject commented-out lines)
    for (const requiredField of requiredFields) {
      if (!field(frontmatter, requiredField)) {
        errors.push(`${file.name}: Missing required field '${requiredField}'`);
      }
    }

    // Check mode value (anchored to reject commented-out lines)
    const modeMatch = frontmatter.match(/^(?!\s*#)\s*mode\s*:\s*(.+)/m);
    if (modeMatch) {
      const mode = modeMatch[1].trim();
      if (!validModes.includes(mode)) {
        warnings.push(`${file.name}: Unusual mode value: '${mode}' (expected: primary, subagent, or all)`);
      }
    }

    // Check for permission section
    const permissionAnalysis = analyzePermission(frontmatter);
    if (!permissionAnalysis.present) {
      warnings.push(`${file.name}: Missing 'permission' section`);
    } else {
      if (permissionAnalysis.inline) {
        errors.push(`${file.name}: 'permission' must be a block mapping, not an inline value (fail-closed)`);
      }
      if (permissionAnalysis.duplicate) {
        errors.push(`${file.name}: duplicate 'permission' block (fail-closed)`);
      }
    }

    // Reject inert top-level permission keys (e.g. command patterns that should
    // be nested under bash: instead of sitting at the permission root).
    validatePermissionKeys(record, errors);

    // Fail closed: a read grant must deny secret files.
    validateReadSecretDenies(frontmatter, file.name, errors);

    // Check for a meaningful introductory heading in body
    // Accept: Role, Description, Responsibilities, Core Responsibilities,
    //         Review Areas, Profile Detection, When to Use, Core Principle, etc.
    const body = record.body;
    if (!/^##?\s+\w/m.test(body)) {
      warnings.push(`${file.name}: Missing content headings`);
    }

    const skillChild = permissionChildBlockOf(frontmatter, 'skill');
    const hasLegacySkillTool = /^\s*tools\s*:[\s\S]*?^\s*skill\s*:\s*true\s*$/m.test(frontmatter);
    const hasSkillAccess = hasLegacySkillTool || !!skillChild;

    if (hasSkillAccess && !/^##\s+Skill Activation Policy\s*$/m.test(body)) {
      warnings.push(`${file.name}: Missing '## Skill Activation Policy' section (recommended when skill access is configured)`);
    }

    if (hasSkillAccess && !skillChild) {
      warnings.push(`${file.name}: Missing 'permission.skill' allowlist (recommended when skill tool is enabled)`);
    }

    if (skillChild && skillChild.duplicate) {
      errors.push(`${file.name}: duplicate 'permission.skill' block (fail-closed)`);
    }

    if (skillChild && skillChild.inline) {
      errors.push(`${file.name}: permission.skill must be a block mapping (fail-closed)`);
    }

    if (skillChild && !skillChild.inline) {
      const permissionMap = parseMapEntries(skillChild.block);

      if (permissionMap.size === 0) {
        errors.push(`${file.name}: permission.skill must be a non-empty mapping (fail-closed)`);
      }

      // Two valid policies: deny-by-default + explicit allows, or allow-all so
      // host and pack skills stay usable. The pack defaults to allow-all because
      // hosts add skills the pack cannot enumerate.
      const wildcardDecision = permissionMap.get('*');
      if (wildcardDecision !== 'deny' && wildcardDecision !== 'allow') {
        errors.push(`${file.name}: permission.skill must include "*": "deny" or "*": "allow"`);
      }

      if (wildcardDecision === 'deny') {
        const allowedSkills = [...permissionMap.entries()]
          .filter(([skillName, decision]) => skillName !== '*' && decision === 'allow')
          .map(([skillName]) => skillName);

        if (allowedSkills.length === 0) {
          warnings.push(`${file.name}: permission.skill has no explicit allow entries`);
        }

        // Unknown names may be host skills, so warn instead of failing.
        if (knownSkills.size > 0) {
          for (const allowedSkill of allowedSkills) {
            // Wildcards are valid patterns; skip strict existence check
            if (allowedSkill.includes('*')) continue;
            if (!knownSkills.has(allowedSkill)) {
              warnings.push(`${file.name}: permission.skill allow entry '${allowedSkill}' does not match any .opencode/skills/<name>/SKILL.md (may be a host skill)`);
            }
          }
        }
      }
    }

    const taskChild = permissionChildBlockOf(frontmatter, 'task');
    const hasLegacyTaskTool = /^\s*tools\s*:[\s\S]*?^\s*task\s*:\s*true\s*$/m.test(frontmatter);
    const hasTaskAccess = hasLegacyTaskTool || !!taskChild;

    if (hasTaskAccess && !taskChild) {
      warnings.push(`${file.name}: Missing 'permission.task' allowlist (recommended when task tool is enabled)`);
    }

    if (taskChild && taskChild.duplicate) {
      errors.push(`${file.name}: duplicate 'permission.task' block (fail-closed)`);
    }

    if (taskChild && taskChild.inline) {
      errors.push(`${file.name}: permission.task must be a block mapping (fail-closed)`);
    }

    if (taskChild && !taskChild.inline) {
      const taskPermissionMap = parseMapEntries(taskChild.block);

      if (taskPermissionMap.size === 0) {
        errors.push(`${file.name}: permission.task must be a non-empty mapping (fail-closed)`);
      }

      const wildcardDecision = taskPermissionMap.get('*');

      if (!wildcardDecision) {
        warnings.push(`${file.name}: permission.task should include an explicit '*' baseline rule`);
      } else if (wildcardDecision === 'allow') {
        warnings.push(`${file.name}: permission.task uses "*": "allow" (flexible but broad; explicit allowlist is safer)`);
      } else if (!['deny', 'ask', 'allow'].includes(wildcardDecision)) {
        warnings.push(`${file.name}: permission.task wildcard has unexpected decision '${wildcardDecision}'`);
      }

      const allowedTaskTargets = [...taskPermissionMap.entries()]
        .filter(([name, decision]) => name !== '*' && decision === 'allow')
        .map(([name]) => name);

      for (const target of allowedTaskTargets) {
        if (target.includes('*')) continue;

        if (knownAgentModes.has(target)) {
          const mode = knownAgentModes.get(target);
          if (mode !== 'subagent' && mode !== 'all') {
            warnings.push(`${file.name}: permission.task allow entry '${target}' points to a non-subagent mode ('${mode}')`);
          }
          continue;
        }

        if (!knownTaskSubagents.has(target)) {
          warnings.push(`${file.name}: permission.task allow entry '${target}' is unknown (expected known subagent or builtin task agent)`);
        }
      }
    }

    log(colors.green, '  ✓ Basic structure valid');
  }

  validateCommands(errors, warnings, knownAgents);

  // Results
  console.log('');
  log(colors.cyan, '================================');
  log(colors.cyan, 'Validation Results');
  log(colors.cyan, '================================');

  if (errors.length === 0 && warnings.length === 0) {
    log(colors.green, '✅ All agents validated successfully!');
    process.exit(0);
  }

  if (errors.length > 0) {
    log(colors.red, `\n❌ ERRORS (${errors.length}):`);
    for (const err of errors) {
      log(colors.red, `  • ${err}`);
    }
  }

  if (warnings.length > 0) {
    log(colors.yellow, `\n⚠️  WARNINGS (${warnings.length}):`);
    for (const warn of warnings) {
      log(colors.yellow, `  • ${warn}`);
    }
    log(colors.green, '\n✅ Validation complete (warnings only)');
  }

  if (errors.length > 0) {
    process.exit(1);
  }

  process.exit(0);
}

main();
