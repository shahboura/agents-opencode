<p align="center">
  <img src="assets/brand/logo.png" width="88" height="88" alt="" />
</p>

<h1 align="center">OpenCode Agents</h1>

<p align="center"><strong>Four agents. 10 on-demand skills. 7 commands. A review gate for AI-written code.</strong></p>

<!-- markdownlint-disable MD013 -->
<p align="center">
  <a href="https://github.com/shahboura/agents-opencode/actions/workflows/validate.yml">
    <img src="https://github.com/shahboura/agents-opencode/actions/workflows/validate.yml/badge.svg" alt="Validate" /></a>
  <a href="https://www.npmjs.com/package/agents-opencode">
    <img src="https://img.shields.io/npm/v/agents-opencode" alt="npm version" /></a>
  <a href="https://agnts.elkodr.com/">
    <img src="https://img.shields.io/badge/docs-agnts.elkodr.com-blue" alt="Documentation" /></a>
  <a href="https://opensource.org/licenses/MIT">
    <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT" /></a>
</p>
<!-- markdownlint-enable MD013 -->

A review and gate kit for [OpenCode](https://opencode.ai). The goal: ship more AI-written
changes with less babysitting, and know that each one is correct, secure, and maintainable
before it merges.

It is not an agent framework. Write code with OpenCode's built-in `build` agent (or any
harness). This kit adds three things around it:

1. **Specify.** The `alignment` skill and a plan with `## Acceptance` and `## Checks`, so
   "done" is written down before the code is.
2. **Enforce.** A CI workflow template: lint, tests, secret scan, dependency audit, and
   Semgrep as required checks, with branch protection. A local hook alone can be bypassed.
3. **Review.** A read-only `@review` agent that judges a frozen diff through one lens at a
   time (requirements, code, security, architecture, ux-responsive, ponytail). Every change
   gets `security` and `code`; the others run only when the change calls for them, and a
   judge pass merges the reports when 3 or more lenses ran.

## Quick Start

**Requires:** Node.js 24 or newer and the [OpenCode CLI](https://opencode.ai/docs/cli/).

```bash
npx agents-opencode --project .   # install into this project's .opencode/
opencode                          # start the TUI
/review-gate                      # review the staged change before you commit
```

For enforcement, copy [`templates/ci/review-gate.yml`](./templates/ci/review-gate.yml) to
`.github/workflows/` and follow [`templates/ci/README.md`](./templates/ci/README.md) to make
its jobs required checks.

**What it writes:** the kit's `.opencode/` tree (agents, commands, skills, instructions,
plugin helpers) into the OpenCode config dir (`$XDG_CONFIG_HOME/opencode/` or
`~/.config/opencode/` for `--global`, `.opencode/` for a project), plus only the
`opencode.json` keys it manages (permission defaults; `$schema` when it creates the file).
Other keys are never touched, and previous versions are backed up to `.backups/` inside the
install directory.

```bash
npx agents-opencode --status              # show detected install scopes
npx agents-opencode --update              # update detected installs
npx agents-opencode --uninstall --global  # remove a global install
npx agents-opencode --global --target v2  # emit OpenCode v2 config keys (default: auto)
```

## Pairs well with

- **[ponytail](https://github.com/DietrichGebert/ponytail)** (MIT) for the writing side: it
  keeps the coding agent to the smallest complete change and never cuts validation, error
  handling, security, or accessibility. Install it from upstream (its `SKILL.md` or
  `AGENTS.md`); this kit's `ponytail` review lens checks the result.
- **Claude Code's `/code-review` and `/security-review`** when you work in Claude Code.

## Agents

Four agents ship in the pack. Three are read-only subagents; `gatekeeper` is the CI runner.

| Agent | Best for |
|---|---|
| `@review` | Lens-by-lens review of a frozen diff, and the judge pass that merges 3 or more lens reports |
| `@researcher` | Grounding a high-stakes decision in current, dated sources |
| `@brutal-critic` | Scoring a content draft against a rubric, with line-cited fixes |
| `@gatekeeper` | CI only: runs the risk-tiered lenses (and a judge when 3+ run) on a pull request with no shell, no web, and one writable file |

## Commands

| Command | Description |
|---|---|
| `/review-gate` | Freeze the staged diff, run the plan's checks, dispatch the risk-tiered lenses, judge when 3+ run |
| `/code-review` | Code and security lenses on a scope you name |
| `/security-audit` | Security lens, citing scanner output |
| `/architecture-review` | Design review for robustness and scalability |
| `/design-audit` | Compare current design references with `DESIGN.md` |
| `/blog-post` | Draft a post with the `blogger` skill, then hand it to `@brutal-critic` |
| `/content-review` | Score a draft against the `brutal-critic` rubric |

**Command surface:** the pack registers 21 catalog entries (4 agents + 7 commands + 10 skills).

## Skills

10 skills live under `.opencode/skills/`, each defined in a `SKILL.md`. They load only when
invoked:

- **Specify:** `alignment`, `decision-grounding`, `code-change-impact`.
- **Build discipline:** `test-driven-development`, `systematic-debugging`,
  `verification-before-completion` (adapted from obra/superpowers), `writing-for-agents`.
- **Content:** `blogger`, `career-writing`, `brutal-critic`.

Language and framework rules belong in linters, type-checker settings, and CI, not in
prompts.

## The gate in this repo

This repo dogfoods a stricter local gate: `npm run gate:freeze` snapshots the staged diff
(`.gate/review.patch` leaves out deleted files and lockfiles), lenses record hash-bound
evidence with `npm run gate:lens`, and a pre-commit hook refuses a commit without a matching
pass. Each lens call appends to `.gate/metrics.jsonl` (findings, script-catchable findings,
tokens) so lens cost can be tuned over time. See the
[Review Gate](https://agnts.elkodr.com/review-gate/) docs.

## Validation

Run `npm run doctor` for the full local suite (agent contracts, markdown lint, docs links,
installer, gate, and eval checks). `npm run eval:agents` runs the deterministic agent and
command contract checks.

## Docs

- **[Getting Started](https://agnts.elkodr.com/getting-started/)**
- **[Review Gate](https://agnts.elkodr.com/review-gate/)**
- **[Commands](https://agnts.elkodr.com/commands/)**
- **[Skills Matrix](https://agnts.elkodr.com/skills-matrix/)**
- **[Removed components](https://github.com/shahboura/agents-opencode/blob/main/DEPRECATIONS.md)**
- **[OpenCode v1/v2 Support](https://agnts.elkodr.com/opencode-v1-v2-support/)**

## License

[MIT](./LICENSE) © 2025–2026 Shehab Elhadidy. Portions adapted from third-party
projects; see [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
