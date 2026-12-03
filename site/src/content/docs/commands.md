---
title: Commands and skills
description: Every slash command and skill in the kit, which agent runs it, and when it loads.
---

Type `/command-name` in the OpenCode TUI. Text after the name reaches the command as
`$ARGUMENTS`, so `/code-review src/auth` reviews only `src/auth`.

## Review commands

| Command | Agent | Does |
| --- | --- | --- |
| `/review-gate` | `build` | Freeze the staged diff, run the plan's checks, run the lens panel. See [Review gate](/review-gate/). |
| `/code-review` | `review` | Code and security lenses on a scope you name |
| `/security-audit` | `review` | Security lens, citing scanner output |
| `/architecture-review` | `review` | Design review for robustness and scalability |
| `/design-audit` | `researcher` | Compare current design references with `DESIGN.md` and propose at most 3 sourced changes |

The ad-hoc commands review whatever scope you name, without freezing a diff, and record
nothing.

## Skills

Skills load on demand: an agent loads one when the task matches, or when you ask for it
by name ("use the alignment skill"). `review` and `brutal-critic` allow every
skill, including your own and your host's; `gatekeeper` and `researcher` load none.

| Skill | Loads when |
|---|---|
| `alignment` | A request is ambiguous or high-stakes and has no acceptance criteria yet |
| `decision-grounding` | A decision is expensive to reverse; dispatches `@researcher` |
| `code-change-impact` | A change touches shared code or a public contract |
| `test-driven-development` | Feature or bugfix work, test first |
| `systematic-debugging` | A bug, test failure, or unexpected behavior |
| `verification-before-completion` | Before claiming a task is done |
| `writing-for-agents` | Writing a skill, agent file, or `AGENTS.md` |

The `ux-responsive` lens reads `.opencode/instructions/review/design-review.md`, and the
`ponytail` lens reads `code-smells.md` in the same folder.

## Extras: content tools

The kit also ships tools for prose. They review drafts, not code, and are outside the
review gate.

| Command | Agent | Does |
| --- | --- | --- |
| `/blog-post` | `build` | Draft a post with the `blogger` skill, then send it to `@brutal-critic` |
| `/content-review` | `brutal-critic` | Score a draft against a rubric, with line-cited fixes |

Skills: `blogger` (posts and scripts), `career-writing` (resumes, cover letters, bios),
and `brutal-critic` (the rubric).

## Custom commands

Add a file to `.opencode/commands/`:

```yaml
---
description: What this command does
agent: review
subtask: true
---
```

On OpenCode v2, `subtask` is a deprecated alias for `subagent`; prefer `subagent` in
v2-only commands. See the [OpenCode commands docs](https://opencode.ai/docs/commands/).
