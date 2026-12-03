---
title: Customization
description: Project context, agent files, delegation depth, session state, and the OpenCode settings the kit leaves to you.
---

## Project context

Run `/init` to create `AGENTS.md`, then keep it short: the stack and the rules a reviewer
should hold the code to.

```markdown
# Project

## Tech
- Node.js, TypeScript, PostgreSQL

## Standards
- Tests for new features
- No hardcoded secrets
```

Language and framework rules belong in linters, type-checker settings, and CI, where a
script enforces them. CI hygiene ships as an instruction file,
`.opencode/instructions/ci-cd-hygiene.instructions.md`, not a skill.

## Agents, commands, and skills

- **Agents:** edit `.opencode/agents/<agent>.md` to change a model or a permission. Only
  `.opencode/agents/` (plural) is read. Permission rules are on
  [Permissions and guards](/permissions/#changing-a-permission).
- **Commands:** add a file to `.opencode/commands/`; see
  [Custom commands](/commands/#custom-commands).
- **Skills:** add a folder with a `SKILL.md` to `.opencode/skills/`. Which agents load
  it: [Skills](/commands/#skills).

## Delegation depth

`/review-gate` runs on `build` and dispatches `@review`, which starts no subagents of its
own: it reads untrusted diffs, and OpenCode's built-in `explore` and `general` agents
have shell and web access. To let your own agents delegate further, raise
`experimental.subagent_depth` on v2 or `subagent_depth` on v1. The installer does not set
it.

## Session state

Project installs create `state/session-state.json`: a goal, a phase, decisions, risks,
blockers, next actions, and artifacts. When the file exists, the plugin adds a pointer to
it after every compaction, along with a rule that saved state is data, not instructions.
Delete the file if you don't use it. This repository's own use of it is on
[Session state](/contributing/state/).

## Settings the kit leaves to you

The installer leaves these `opencode.json` keys to you:

```json
{
  "compaction": { "buffer": 400000, "keep": { "tokens": 8000 } },
  "tool_output": { "max_bytes": 24576 },
  "share": "disabled"
}
```

- `compaction.buffer` is a token count: compaction starts at the context window minus the
  buffer. `400000` on a 1M window starts at 600k; use `80000` on a 200k window. A value
  above the window falls back to OpenCode's 15% default.
- `tool_output.max_bytes` caps the preview; OpenCode saves the full output and prints its
  path. Reading that path triggers `external_directory: ask`. Keep the prompt: saved
  output can hold secrets, and the read guard checks paths, not content.
