---
title: The gate in this repo
description: The hash-bound review gate this repository runs on its own changes - scripts, hooks, risk paths, and limits.
---

This repository records every review of its own changes and puts a summary in the pull
request. The `npm run gate:*` scripts, `scripts/gate/`, and `.githooks/` exist only here:
they are not in the npm package. The lenses, panel rules, and outcomes are the ones on
[Review gate](/review-gate/).

## Roles

- The agent runs the lenses, records each one, records the pass, and pastes the summary
  into the pull request.
- The user approves by merging. When the summary starts with `Risk path: read the diff`,
  they read the diff first.
- CI and the merge are the gate. The local pre-commit hook enforces the pass only where
  `git config gate.required true` is set; otherwise it prints a reminder.

## Entry points

- **Plan review.** `@review` with the `requirements` lens reads `.gate/plan.md` before a
  plan is presented. A plan that still has blocking findings after one revision goes to
  the user with options.
- **Pre-report review.** A change to permissions, agents, or skills ships to every
  installed project, so the panel runs before the change is reported as applied.
- **Before the pull request.** The flow below.

## Flow

```bash
npm run gate:freeze    # .gate/diff.patch, .gate/review.patch, .gate/manifest.json
# run the panel on .gate/review.patch, saving each report to a file
npm run gate:lens -- --name code --verdict PASS --findings 3 --fixed 3 --high 0   --model sonnet --script-catchable 1 --report code-report.md
npm run gate:pass -- --verdict PASS --lenses security,code
npm run gate:summary   # paste into the PR body; also written to .gate/summary.md
```

- `gate:freeze` refuses a non-trivial diff with no `.gate/plan.md`, no `## Acceptance`
  criteria, or unpaired `- run:` / `- expect:` lines. It prints the size band, the
  required panel, and whether security-relevant paths changed.
- `gate:lens` takes the **first-round** counts: `--findings` raised, `--fixed` fixed
  since, `--high` still open. After a fix and re-freeze, re-record the lens with its
  first-round table, never with the zeros of a clean re-review. Each call appends a line
  to `.gate/metrics.jsonl`.
- `gate:pass` and `gate:summary` refuse a PASS with an unfixed high or critical finding,
  a finding row with no `file:line` or failure scenario, a clean PASS with no `checked:`
  line, counts that differ from the report's rows, stale evidence, and a panel below the
  required one. A large diff without `requirements` passes
  `--skip-requirements "<reason>"`. Keep the `--` before the flags, or npm swallows them.
- `npm run gate:check` reports the gate state for the current diff.

A **trivial** diff (at most 2 staged entries, no risk path, no gitlink) needs no lenses:
`npm run gate:quick` chains `gate:freeze`, `npm run doctor`, and `gate:pass`.

## Size bands and paths

`gate:freeze` sizes the diff, and `gate:pass` enforces the panel for its band:

| Size | Files and changed lines | Required panel |
|---|---|---|
| small or medium | small: at most 3 files and 150 lines; medium: up to 12 files and 600 lines | `security`, `code` |
| large | more than 12 files or 600 lines, or any binary file | `security`, `code`, and `requirements` or a skip reason |

A **risk path** makes a diff non-trivial: any staged path under `scripts/`, `.opencode/`,
`.github/`, `.githooks/`, `site/`, `evals/`, `adapters/`, or `templates/ci/`; the root
files `install.js`, `package.json`, `opencode.json`, `opencode.jsonc`, `AGENTS.md`,
`.gitleaks.toml`, `.gitmodules`, or `.npmrc`; any `package-lock.json`, `yarn.lock`,
`pnpm-lock.yaml`, or `.gitattributes`; or a staged gitlink. A one-line edit under
`site/` is not trivial.

A **security-relevant path** allows a second delta round: `.github/`, `.githooks/`,
`scripts/gate/`, `templates/ci/`, `.opencode/agents/`, `.opencode/commands/`,
`.opencode/instructions/`, `.opencode/lib/`, `.opencode/plugins/`, `.opencode/skills/`,
the root risk files, a lockfile, or a `.gitattributes`.

## Budget and edge cases

- 8 reviewer dispatches per task plus 2 for the plan review. A cycle is one panel; the
  delta rules are on [Review gate](/review-gate/#fixing-findings).
- Collect background lens runs before the next user turn; never leave a review in flight
  across a handoff.
- The gate runs once per push. A WIP commit may only freeze a snapshot; amend or add a
  fix commit before pushing.
- Only new failures block: compare against the branch point.
- If the diff changes mid-cycle, restart the gate.

Declined blocking findings (critical, or any security, data-loss, or requirement miss)
go to a user decision table; declined others go to a rationale table:

| ID | Lens | Finding | Location | Why declined | Decision |
|----|------|---------|----------|--------------|----------|
| C1 | security | [verbatim] | file:line | [rationale] | Apply / Accept risk / Defer |

## The local hook

Turn it on with `npm run gate:install` and `git config gate.required true`. It then
refuses a commit unless `.gate/pass.json` matches the staged tree, and the post-commit
hook consumes the pass. `SKIP_GATE=1 git commit ...` skips it for one command; never
export it.

:::caution[A guardrail, not a security boundary]
`.gate/pass.json` is an unsigned marker and can be forged, and `git commit --no-verify`
skips the hook. Merge commits run `post-merge`, not `post-commit`, so a pass can linger
and approve the same tree again. CI and the reviewed merge are the gate.
:::
