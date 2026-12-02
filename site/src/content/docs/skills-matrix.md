---
title: Agent Skills Matrix
description: Skill access policy, when each skill loads, and which agent each command routes to.
sidebar:
  order: 8
---

The pack allows **all skills** by default (`skill: {"*": "allow"}`), so host and
plugin skills keep working. This page says when each skill should load, not who may
load it.

:::tip[What you get]
- All 10 skills, grouped by the part of the kit they serve.
- When each one loads, and which agent or command uses it.
:::

## Skill Trigger Guide (Canonical)

| Task intent | Skill to load | Typical user |
|---|---|---|
| Ambiguous or high-stakes request with no acceptance criteria yet | `alignment` | `build`, `plan` |
| Ground a high-stakes decision in current sources (deprecations, API changes, workaround smell) | `decision-grounding` | `build`, `plan` (dispatches `@researcher`) |
| Blast radius of a change to shared code or a public contract | `code-change-impact` | `@review` (architecture lens), `build` |
| Debugging a bug, test failure, or unexpected behavior | `systematic-debugging` | `build` |
| Test-first feature or bugfix work | `test-driven-development` | `build` |
| Evidence before a completion claim, commit, or PR | `verification-before-completion` | `build` |
| Writing a skill, agent file, instruction file, or `AGENTS.md` | `writing-for-agents` | `build` |
| Content drafting (blogs, podcasts, YouTube, LinkedIn posts) | `blogger` | `build` (via `/blog-post`) |
| Career material (resumes, LinkedIn profiles, cover letters, bios) | `career-writing` + `blogger` | `build` |
| Content critique and scoring | `brutal-critic` | `@brutal-critic` |

Language and framework rules are not skills here. Put them in linters, type-checker
settings, and CI, where a script enforces them instead of a prompt.

Trigger policy:
- Load skills only on demand for the active task.
- Start with one relevant skill; add a second only for an explicit cross-domain need.

## Review references

The review lenses read two reference files instead of skills:

- `.opencode/instructions/review/design-review.md` and `design.template.md` for the
  `ux-responsive` lens.
- `.opencode/instructions/review/code-smells.md` for the `ponytail` lens.

## Command Routing Matrix

Arguments passed in `/command-name [argument]` reach the command body via `$ARGUMENTS`.

| Command | Target agent | Purpose |
| --- | --- | --- |
| `/architecture-review` | `review` | Review design for quality attributes |
| `/blog-post` | `build` | Draft a blog post with the `blogger` skill |
| `/code-review` | `review` | Code and security lenses on a named scope |
| `/content-review` | `brutal-critic` | Score and critique content quality |
| `/design-audit` | `researcher` | Reference-first design proposals against DESIGN.md |
| `/review-gate` | `build` | Freeze the staged diff, run checks, dispatch lenses, judge |
| `/security-audit` | `review` | Security lens, citing scanner output |

## Verify It Worked

```bash
ls .opencode/skills | wc -l
```

Prints 10, one directory per skill.
