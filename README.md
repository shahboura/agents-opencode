<p align="center">
  <img src="assets/brand/logo.png" width="88" height="88" alt="" />
</p>

<h1 align="center">OpenCode Agents</h1>

<p align="center"><strong>Review AI-written code before it merges.</strong></p>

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

A review and gate kit for [OpenCode](https://opencode.ai). OpenCode's own `build` agent
writes the code; this kit adds three things around it:

1. **Specify.** A plan with `## Acceptance` and `## Checks`, so "done" is written down
   before the code is.
2. **Review.** A read-only `@review` agent judges the frozen diff, one lens per task.
   Every change gets `security` and `code`; the others run when the change calls for them.
3. **Enforce.** A CI workflow runs lint, tests, a secret scan, a dependency audit,
   Semgrep, and the review; branch protection makes them required checks.

## Quick start

**Requires:** Node.js 24 or newer and the [OpenCode CLI](https://opencode.ai/docs/cli/).

```bash
npx agents-opencode --project .   # install into this project's .opencode/
opencode                          # start the TUI
/review-gate                      # review the staged change before you commit
```

For enforcement, run `npx agents-opencode --ci` and follow
[`templates/ci/README.md`](./templates/ci/README.md).

**What it writes:** agents, commands, skills, instructions, and a plugin into `.opencode/`
(or the global OpenCode config directory with `--global`), plus `$schema`, the plugin key,
and permission defaults in `opencode.json`. Other keys are never touched, and replaced
files are backed up to `.backups/` in the install directory.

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

## What's in the kit

- **Agents:** `@review` (the lenses and the judge), `@gatekeeper` (runs the review in CI
  with no shell or web), and `@researcher` (checks high-stakes decisions against current
  sources).
- **Commands:** `/review-gate`, plus `/code-review`, `/security-audit`,
  `/architecture-review`, and `/design-audit` for ad-hoc reviews.
- **Skills:** `alignment` and `decision-grounding` for specifying, and
  `test-driven-development`, `systematic-debugging`, `verification-before-completion`
  (adapted from obra/superpowers), `code-change-impact`, and `writing-for-agents` for the
  writing agent.
- **Extras for prose:** `@brutal-critic`, `/blog-post`, `/content-review`, and the
  `blogger` and `career-writing` skills.

## Contributing

This repository reviews its own changes with a stricter, recorded gate and runs
`npm run doctor` before every pull request. See [CONTRIBUTING.md](./CONTRIBUTING.md) and
[The gate in this repo](https://agnts.elkodr.com/contributing/gate/).

## Docs

- **[Getting started](https://agnts.elkodr.com/getting-started/)**
- **[Review gate](https://agnts.elkodr.com/review-gate/)**
- **[CI enforcement](https://agnts.elkodr.com/ci/)**
- **[Commands and skills](https://agnts.elkodr.com/commands/)**
- **[OpenCode v1 and v2](https://agnts.elkodr.com/opencode-v1-v2-support/)**
- **[Removed components](https://github.com/shahboura/agents-opencode/blob/main/DEPRECATIONS.md)**

## License

[MIT](./LICENSE) © 2025–2026 Shehab Elhadidy. Portions adapted from third-party
projects; see [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
