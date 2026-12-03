---
title: Commands & Skills
description: Slash commands and reusable skills for the review and gate kit.
sidebar:
  order: 4
---

## Commands

:::tip[What you get]
- Every slash command in the pack, with what it does and when to run it.
- The mapping from command to agent, so you can pick the right entry point.
:::

Type `/command-name` in the OpenCode TUI to run. Most commands accept an optional
argument to scope the task: `/command-name [argument]`.

| Command | Purpose |
| --- | --- |
| `/review-gate` | Freeze the staged diff, run the plan's checks, dispatch the risk-tiered lenses, judge when 3+ run |
| `/code-review` | Code and security lenses on a named scope |
| `/security-audit` | Security lens, citing scanner output |
| `/architecture-review` | Review design for quality attributes |
| `/design-audit` | Reference-first design proposals against DESIGN.md |
| `/blog-post` | Write a blog post |
| `/content-review` | Score and critique content quality |

`/review-gate` is the local early warning. The enforcing copy runs in CI through the
kit's reusable workflow (`npx agents-opencode --ci` writes the caller); see
[Review gate](/review-gate/#ci-enforcing).

## Skills

Skills load on demand via the `skill` tool. For the full list and when each one loads,
see [Skills Matrix](/skills-matrix/).

Docs and agent-config checks ship as npm scripts, not skills:

- `npm run validate:docs`: docs lint and link checks
- `npm run doctor`: the full local validation suite
- `node scripts/validate-agents.js`: agent config only

### Validation details

- External links are checked on demand with `npm run validate:docs:external`, and in a
  scheduled, non-blocking CI workflow.
- `npm run validate:commands` checks the command tables against the command frontmatter.
- Unreleased changelog bullets start with `[capability:<label>]`; check with
  `npm run validate:changelog`.

### Skill and task permissions

Pack agents allow all skills (`"*": "allow"`) so host skills keep working. To restrict
skills or subagents for your own agents, deny by default and allow by name:

```yaml
permission:
  skill:
    "*": "deny"
    "alignment": "allow"
  task:
    "*": "deny"
    "review": "allow"
```

Rules are evaluated in order and the last match wins. Global rules lose to agent rules,
so restrict pack agents by editing their installed file or with a v2 `integration.use`
policy.

## Custom Commands

Add command files to `.opencode/commands/` with frontmatter:

```yaml
---
description: What this command does
agent: recommended-agent
subtask: true
---
```

In OpenCode **v1**, `subtask: true` runs the command as a subtask. In **v2**, `subtask`
is a deprecated alias for `subagent`; prefer `subagent` in new v2-native commands. See
[OpenCode v1/v2 Support](/opencode-v1-v2-support/) and the
[OpenCode Commands docs](https://opencode.ai/docs/commands/).

## Verify It Worked

```bash
ls .opencode/commands/*.md | grep -v README | wc -l
```

Prints 7, one line per command.

## Next Steps

- **[Agents](/agents/)**
- **[Review gate](/review-gate/)**
