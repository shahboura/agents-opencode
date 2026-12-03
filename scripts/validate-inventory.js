#!/usr/bin/env node
'use strict';

/**
 * Inventory Validator
 * Asserts stated inventory counts match the filesystem across the package,
 * README, docs site, and adapter manifests.
 */

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const SKILLS_DIR = path.join(ROOT, '.opencode', 'skills');
const COMMANDS_DIR = path.join(ROOT, '.opencode', 'commands');
const AGENTS_DIR = path.join(ROOT, '.opencode', 'agents');

// Only current-state statements are checked; historical sandbox claims such as
// "27 skills verified on v2.0.30" describe a past run and are deliberately skipped.
const SOURCES = [
  {
    file: 'package.json',
    patterns: [
      {
        label: 'description skills',
        regex: /(\d+) on-demand skills/,
        values: ['skills'],
      },
    ],
  },
  {
    file: 'README.md',
    patterns: [
      {
        label: 'tagline',
        regex: /<strong>(\w+) agents\. (\d+) on-demand skills\. (\d+) commands\./,
        values: ['agents', 'skills', 'commands'],
      },
      {
        label: 'agent roster intro',
        regex: /(\w+) agents ship in the pack/,
        values: ['agents'],
      },
      {
        label: 'catalog surface',
        regex: /registers (\d+) catalog entries \((\d+) agents \+ (\d+) commands \+ (\d+) skills\)/,
        values: ['catalog', 'agents', 'commands', 'skills'],
      },
      {
        label: 'skills live under',
        regex: /(\d+) skills live under `\.opencode\/skills\/`/,
        values: ['skills'],
      },
      {
        label: 'on-demand skills',
        regex: /(\d+) on-demand skills/,
        values: ['skills'],
      },
    ],
  },
  {
    file: 'site/src/content/docs/index.mdx',
    patterns: [
      {
        label: 'page description',
        regex: /description: "(\d+) specialized agents and (\d+) on-demand skills/,
        values: ['agents', 'skills'],
      },
      {
        label: 'landing headline',
        regex: /(\w+) agents\. One command\./,
        values: ['agents'],
      },
      {
        label: 'agents card',
        regex: /description="(\w+) agents and when to use each\."/,
        values: ['agents'],
      },
      {
        label: 'specialist agents',
        regex: /(\d+) specialist agents/,
        values: ['agents'],
      },
      {
        label: 'on-demand skills',
        regex: /(\d+) on-demand skills/,
        values: ['skills'],
      },
      {
        label: 'slash commands',
        regex: /(\d+) slash commands/,
        values: ['commands'],
      },
    ],
  },
  {
    file: 'site/src/content/docs/agentic-installation.md',
    patterns: [
      {
        label: 'verify table',
        regex: /(\d+) agents, (\d+) skills, (\d+) commands landed/,
        values: ['agents', 'skills', 'commands'],
      },
      {
        label: 'verify block agents',
        regex: /# (\d+) agents/,
        values: ['agents'],
      },
      {
        label: 'verify block skills',
        regex: /# (\d+) skills/,
        values: ['skills'],
      },
      {
        label: 'verify block commands',
        regex: /# (\d+) slash commands/,
        values: ['commands'],
      },
    ],
  },
  {
    file: 'site/src/content/docs/getting-started.mdx',
    patterns: [
      {
        label: 'install prompt counts',
        regex: /\((\d+) agents, (\d+) skills, (\d+) commands\)/,
        values: ['agents', 'skills', 'commands'],
      },
    ],
  },
  {
    file: 'site/src/content/docs/agents/index.md',
    patterns: [
      { label: 'page description', regex: /description: (\w+) specialist agents/, values: ['agents'] },
    ],
  },
  {
    file: 'site/astro.config.mjs',
    patterns: [
      { label: 'site description', regex: /OpenCode agents: (\d+) specialized agents and (\d+) on-demand skills/, values: ['agents', 'skills'] },
      { label: 'social title', regex: /OpenCode Agents: (\d+) specialist agents, (\d+) on-demand skills/, values: ['agents', 'skills'] },
    ],
  },
  {
    file: 'site/public/og.svg',
    patterns: [
      { label: 'image title', regex: /<title>OpenCode Agents: (\d+) specialist agents and (\d+) on-demand skills/, values: ['agents', 'skills'] },
      { label: 'image text', regex: />(\d+) specialist agents &#183; (\d+) on-demand skills/, values: ['agents', 'skills'] },
    ],
  },
  {
    file: 'site/public/llms.txt',
    patterns: [
      {
        label: 'specialist agents',
        regex: /(\d+) specialist agents/,
        values: ['agents'],
      },
      {
        label: 'on-demand skills',
        regex: /(\d+) on-demand skills/,
        values: ['skills'],
      },
      {
        label: 'slash commands',
        regex: /(\d+) slash/,
        values: ['commands'],
      },
    ],
  },
  {
    file: 'adapters/claude-code/README.md',
    patterns: [
      {
        label: 'on-demand skills',
        regex: /(\d+) on-demand skills/,
        values: ['skills'],
      },
    ],
  },
  {
    file: 'adapters/claude-code/.claude-plugin/plugin.json',
    patterns: [
      {
        label: 'on-demand skills',
        regex: /(\d+) on-demand skills/,
        values: ['skills'],
      },
    ],
  },
  {
    file: 'adapters/claude-code/.claude-plugin/marketplace.json',
    patterns: [
      {
        label: 'on-demand skills',
        regex: /(\d+) on-demand skills/,
        values: ['skills'],
      },
    ],
  },
];

function listSkillDirs() {
  return fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort();
}

function countMarkdown(dir, excluded) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .filter((entry) => !excluded.includes(entry.name.toLowerCase())).length;
}

// Counts may be written as digits ("7") or words ("Seven"); unknown words become NaN
// and so always fail the comparison.
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty'];

function toNumber(text) {
  if (/^\d+$/.test(text)) return Number(text);
  const index = NUMBER_WORDS.indexOf(String(text).toLowerCase());
  return index === -1 ? Number.NaN : index;
}

function checkStatedCounts(errors, counts) {
  for (const source of SOURCES) {
    const filePath = path.join(ROOT, source.file);
    if (!fs.existsSync(filePath)) {
      errors.push(`${source.file}: file is missing (cannot verify its stated counts)`);
      continue;
    }

    const content = fs.readFileSync(filePath, 'utf8');
    for (const pattern of source.patterns) {
      const matches = [...content.matchAll(new RegExp(pattern.regex, 'g'))];
      if (matches.length === 0) {
        errors.push(`${source.file}: ${pattern.label} not found (reworded or removed)`);
        continue;
      }

      for (const match of matches) {
        pattern.values.forEach((key, index) => {
          const stated = toNumber(match[index + 1]);
          const actual = counts[key];
          if (stated !== actual) {
            errors.push(`${source.file}: ${pattern.label} states ${key}=${stated}, filesystem has ${actual}`);
          }
        });
      }
    }
  }
}

function main() {
  const skillDirs = listSkillDirs();
  const counts = {
    agents: countMarkdown(AGENTS_DIR, []),
    commands: countMarkdown(COMMANDS_DIR, ['readme.md']),
    skills: skillDirs.length,
    catalog: 0,
  };
  counts.catalog = counts.agents + counts.commands + counts.skills;

  const errors = [];
  checkStatedCounts(errors, counts);

  if (errors.length > 0) {
    console.error('❌ Inventory validation failed:\n');
    for (const error of errors) {
      console.error(`- ${error}`);
    }
    process.exit(1);
  }

  console.log(
    `✅ Inventory matches filesystem and stated counts (${counts.agents} agents, ` +
      `${counts.commands} commands, ${counts.skills} skills)`
  );
}

main();
