---
title: Review Gate
description: How changes are reviewed before changes leave your machine (push/PR) - automated Tier 1 checks plus a multi-lens adversarial Tier 2 panel with triage and human decision points.
sidebar:
  order: 14
---

The Review Gate is the final checkpoint before a commit leaves your machine
(push / PR / merge) - not merely before the first local commit. It has two tiers: a
deterministic automated harness (Tier 1) and a risk-gated, multi-lens adversarial
review (Tier 2).

:::tip[What you get]
- What runs before a change leaves your machine.
- Which findings block a commit and which are advisory.
:::

The gate runs in three places:

- **CI (enforcing):** the kit's reusable `review-gate` workflow runs the deterministic
  checks, then the lenses (and a judge when 3 or more run) on every pull request.
  Required status checks plus branch protection are what actually stop a merge; see
  [CI (enforcing)](#ci-enforcing).
- **`/review-gate` (local early warning):** the same lenses on the staged diff, before a
  commit or PR.
- **The pre-commit hook (this repo):** a stricter local gate that refuses a commit
  without a hash-bound pass. Described under [Enforcement](#enforcement).

Within a change it has three entry points: a **plan review** (`@review` with the
`requirements` lens against `.gate/plan.md`, before a plan is presented; record the
verdict or a stated skip reason), a **pre-report review** for
changes that ship to installed users (permissions, agents, skills: run the panel before
reporting the change as applied), and the **pre-commit gate** below. A plan review that
still has blocking findings after one revision goes to the user with options; it never
proceeds silently.

The pre-report review exists because a permissions or agent change cannot be un-shipped by a
later commit: reviewing only at commit means the change is already presented as done, and its
blast radius (every installed project) went unexamined.

This page is the **canonical full spec**. `/review-gate` and the CI workflow follow it.

## CI (enforcing)

The kit publishes a reusable workflow, `shahboura/agents-opencode/.github/workflows/review-gate.yml`.
Your repository keeps a short caller that pins it to a release:

```bash
npx agents-opencode --ci   # writes .github/workflows/review-gate.yml
```

`--ci` never overwrites an existing file and prints the branch-protection steps. `--update`
moves the pinned tag only while the file is still what the installer wrote. Keep the tag
current with a Dependabot `github-actions` entry.

The workflow runs `checks`, `secrets` (gitleaks), `dependencies` (`npm audit`), and
`semgrep`, then `ai-review`. `ai-review` installs the kit at the workflow's own release and
runs the `gatekeeper` agent, so the reviewer's agents never come from the pull request. A
missing or malformed outcome fails the job. `fail-on: changes-requested` tightens it.

Inputs, secrets, required check names, and a self-hosted copy are in
`templates/ci/README.md`.

## Tier 1 - Automated Harness

- Run `npm run doctor` (or the stack equivalent) first.
- Fast-fail: Tier 2 lenses only start when Tier 1 has no hard failures.
- Only **new** failures block - compare against the branch-point state.
- If tooling is unavailable, warn and proceed; for security-surface changes, escalate.

## Tier 2 - Multi-Lens Adversarial Review

Risk-gated: **required** for agent, skill, instruction, CI, security, or feature
changes, or more than two staged entries. Optional otherwise for diffs the gate
classifies as trivial (at most two staged entries, no risk path, no gitlink) -
typically comment-only or docs-only edits; `site/` docs are non-trivial.

The diff is frozen to a patch file. The canonical freeze is `npm run gate:freeze`, which writes
the staged snapshot to `.gate/diff.patch` plus `.gate/manifest.json`. Lenses read
`.gate/review.patch` instead: the same diff without deleted files and lockfiles, which carry
no reviewable logic. Deleted paths go to `.gate/deleted.txt`, so a lens can still check for
dangling references. A non-trivial diff also
requires `.gate/plan.md`, written when the plan is approved. The plan must carry acceptance
criteria and executable checks, and `gate:freeze` hashes it into the manifest:

```markdown
## Acceptance
- the endpoint returns 200 for a valid token
- an audit row is written for every attempt

## Checks
- run: npm test
- expect: exit 0
```

Freeze refuses a non-trivial diff with no plan, a plan with no `## Acceptance` criteria, or a
plan with no matching `- run:` / `- expect:` pairs. `## Acceptance criteria` is accepted as the
same heading. To freeze by hand:

```bash
git add -N . && git diff --diff-filter=d HEAD -- . ':(exclude,glob)**/package-lock.json' > .gate/review.patch
git diff --name-only --diff-filter=D HEAD > .gate/deleted.txt
```

Every lens brief names the patch path it must read; lenses read that file directly, since they
are not assumed to have shell access. If the named file is missing or empty, `@review` returns
`INSUFFICIENT_DIFF` and reads no other source. Then one
fresh `@review` subagent runs per lens, concurrently. Each lens receives only the frozen diff,
the plan, and its lens brief - never the implementation reasoning.

Each lens records hash-bound evidence before the gate can pass:

```bash
npm run gate:lens -- --name code --verdict PASS --findings 3 --fixed 3 --high 0 \
  --model sonnet --script-catchable 1 --report code-report.md   # repeat per lens
npm run gate:pass -- --verdict PASS --lenses security,code
npm run gate:summary   # markdown block for the PR body, also saved to .gate/summary.md
```

The agent records the evidence and the pass; the human decision is the merge. Record
first-round counts: `--findings` is what the lens raised, `--fixed` how many were fixed
since, and `--high` the high or critical findings still open. `gate:pass` and
`gate:summary` refuse an inconsistent report:

- a PASS that lists an unfixed high or critical finding;
- a finding row with no `file:line` location or no failure scenario;
- a 0-finding PASS with no `checked:` line naming what the lens covered;
- recorded finding counts that differ from the rows in the report.

`gate:summary` prints the tier, then per lens the model, verdict, findings raised and
fixed, and open high or critical count, plus any skipped-lens reason. When the diff touches
a risk path it starts with `Risk path: read the diff` and the files; otherwise it says
`No risk path: merge from summary`.

The local pre-commit hook is opt-in: it enforces the pass only where
`git config gate.required true` is set, and otherwise prints a one-line reminder and
allows the commit. CI and the merge are the gate.

`gate:lens` copies `stagedHash` from `.gate/manifest.json`. `gate:pass` refuses stale,
malformed, or mislabelled evidence, any lens that recorded `FAIL`, and a non-trivial
panel that names a lens with no evidence file — a lens name alone is not a review. The
pre-commit hook re-applies the same rule through `evaluateMarker`, so a hand-written
marker must also carry a `stagedHash` per lens.

Each `gate:lens` call also appends one line to `.gate/metrics.jsonl`: lens, verdict,
findings, script-catchable findings, and tokens when given (`--tokens`). The log
survives commits. See [Tuning the gate](#tuning-the-gate).

`--lenses` accepts only `requirements`, `code`, `security`, `ux-responsive`,
`architecture`, and `ponytail`.

### Tiering

A lens run costs roughly the same whatever the diff size: most of its cost is reading
the brief, the plan, and the surrounding files. So the panel is sized by risk, not run
in full every time.

| Size | Files / changed lines | Required panel |
|---|---|---|
| small | at most 3 files and 150 lines | `security`, `code` |
| medium | up to 12 files and 600 lines | `security`, `code` |
| large | more than 12 files or 600 lines, or any binary file | `security`, `code`, and `requirements` or a skip reason |

`gate:freeze` prints the size, the panel, and whether security-relevant paths changed.
`gate:pass` and the pre-commit hook enforce the required panel. A large diff records why
`requirements` does not apply:

```bash
npm run gate:pass -- --verdict PASS --lenses security,code \
  --skip-requirements "generated files only"
```

The runner adds the other lenses by judgment:

- `requirements` when `## Acceptance` has a criterion no `## Checks` command decides.
- `architecture` when a shared module or public contract changes.
- `ponytail` when the diff adds files, options, or abstractions.
- `ux-responsive` when UI changes.
- A `judge` pass only when 3 or more lenses ran. With 2, the runner merges the reports
  by the judge's rules.

Each lens brief carries only that lens's row from the table below, the frozen patch,
the plan, and the files the lens needs, not the whole `review` agent spec.

### Lenses

| Lens | Runs when | Focus |
|---|---|---|
| requirements | large diffs, or `## Acceptance` criteria no check decides | the plan's `## Acceptance` criteria met; nothing out of scope |
| code | every non-trivial diff | logic errors, correctness, maintainability, tests, performance (complexity, N+1, allocations, caching, index use, pooling, async patterns) |
| security | every non-trivial diff | vulnerabilities, secrets, PII, authn/authz, dependency and license risk; cites scanner output when the brief includes it |
| ux-responsive | UI / markup changes | accessibility, responsive logic, input modes, loading/empty/error states, against `.opencode/instructions/review/design-review.md` |
| architecture | a shared module or public contract changes | reuse of an existing capability, boundary and layer fit, responsibility and state placement (Feature Envy, Shotgun Surgery, Divergent Change, Middle Man) |
| ponytail | the diff adds files, options, or abstractions | Speculative Generality and the deletion test — what the change should delete, inline, or not build; code that re-implements an existing helper, the standard library, or an installed dependency. Never asks to cut validation, error handling, security, or accessibility |

Precondition for the requirements lens: the plan states concrete acceptance criteria
(`## Acceptance`). `gate:freeze` refuses a non-trivial diff whose plan has none, so the
lens always has a spec to judge against. A plan with no criteria is not softened — it is
not freezable.

### Triage and decision panel

1. Classify each finding: critical / high / medium / low. Dedupe across lenses by
   `file:line` + finding. With 3 or more lenses a `judge` pass of `@review` does the
   merge; with 2 the runner does, by the same rules. Either returns one outcome:
   approve, approve-with-comments, or changes-requested, taken from the severity column
   (a `high` row means changes-requested even under a lens's PASS verdict). Lens-reported
   severity is authoritative - the judge and the author may escalate but never downgrade it.
2. Apply objective, low-risk findings directly (style, minor perf, clarity).
3. Declined **blocking** findings (critical, or any security / data-loss /
   requirement-miss at any severity) go to a **user decision panel** - the
   author has no veto over them, and dedupe must never drop a security/data-loss tag.
4. Declined non-critical findings go to a rationale table for the user.

**A finding that would remove something the plan requires must cite it.** The
`architecture` and `ponytail` lenses judge the change against "should this exist at all",
which can collide with an approved criterion. Such a finding carries
`Conflicts-with: criterion-X` (or `Conflicts-with: none`) in its evidence line:

- `Conflicts-with: criterion-X` — the conflict blocks the commit and becomes a user
  decision; the lens cannot veto an approved requirement on its own.
- `Conflicts-with: none` — the finding stands on ordinary severity rules.
- No `Conflicts-with:` line at all — recorded as a suggestion, never blocking.

The requirement wins by default; the plan is the spec both were written from.

Decision panel - declined blocking findings (commit blocked):

| ID | Lens | Finding (reviewer) | Location | Why declined | Decision |
|----|------|--------------------|----------|--------------|----------|
| C1 | security | [verbatim] | file:line | [author rationale] | [ ] Apply [ ] Accept risk [ ] Defer |

Rationale table - declined non-critical findings:

| ID | Lens | Reviewer comment | Severity | Why declined | Disposition |
|----|------|------------------|----------|--------------|-------------|
| M1 | code | [verbatim] | medium | [rationale] | informational |

## Cycles and Budget

- A **cycle** is one review pass: the initial panel is cycle 1, and a scoped delta
  re-review of the fixes is cycle 2.
- **One delta round by default.** It re-runs only the lenses whose blocking findings
  were fixed: `critical` or `high` findings, or those behind a changes-requested
  outcome. Fixes for other `medium` and `low` findings need none. A second delta round
  runs only when the new changes touch a security-relevant path, which `gate:freeze`
  reports: `.github/`, `.githooks/`, `scripts/gate/`, `templates/ci/`,
  `.opencode/agents/`, `.opencode/commands/`, `.opencode/instructions/`,
  `.opencode/lib/`, `.opencode/plugins/`, `.opencode/skills/`, the root risk files
  listed under [Enforcement](#enforcement), a lockfile, or a `.gitattributes`. Every
  security-relevant path is also a risk path. Later rounds return mostly test-quality
  nits.
- Binding task budget: **8 pre-commit reviewer dispatches** per task (the base panel =
  2; delta re-reviews dispatch only the affected lenses), plus **up to 2 plan-review
  dispatches** (initial plan review + one re-review). It **supersedes per-loop caps**.
- A lens that exhausts its step budget returns **PARTIAL**, and a lens with no readable patch
  returns **INSUFFICIENT_DIFF**. Neither is a verdict: re-freeze the patch if it is missing, then
  re-dispatch the affected lens (it counts against the dispatch budget). Never accept either as PASS.
- Background lens runs must be collected and triaged before the next user turn - never leave
  a review in flight across a handoff.
- The gate runs **once per push** (or per tracked-branch commit), not once per implementation chunk.
- A WIP commit may be used **only** to freeze the snapshot; after findings, amend/fixup or
  add a follow-up fix commit before pushing - never push an ungated commit.
- On exhaustion, escalate to the human with structured options.

## Outcomes

| Outcome | Action |
|---|---|
| PASS | Proceed to commit |
| PASS-WITH-CAVEATS | Commit with documented notes - never a declined security/data-loss finding |
| FAIL | Escalate to the human with structured options |

## Skip criteria and edge cases

**Skip criteria (any one):** trivial (at most two staged entries, no risk path,
no gitlink - typically a one-line or comment-only change; the risk-path list
below is authoritative, so a one-line docs edit under `site/` is not trivial), a
pre-existing pre-commit pass, Planning Mode for the pre-commit entry point, or an
explicit user opt-out. The plan review skips only for a trivial plan (one phase, no new
files, no interface or schema change), with the reason recorded in the plan's `### Inputs`
or under `## Plan review` in `.gate/plan.md`.

**Edge cases:**

- **Baseline pollution** - only new failures block; compare against the branch point.
- **Chicken-and-egg** - for validation-infra changes, establish the baseline first.
- **Offline / degraded** - warn and proceed; for security-surface changes, escalate.
- **Reviewer unavailability** - escalate to the human.
- **Self-referential changes** - escalate to the human and exempt from REQUIRED.
- **Idempotency** - cache per diff; skip re-running on rebase.
- **Mid-cycle diff changes** - restart the gate.
- **Cascading Tier 2 to Tier 1 failures** - same cycle, not a new one.
- **Concurrent-lens drift** - all lenses share one frozen snapshot; restart if it changes.
- **Committed before gating** - treat branch-tip vs base as the frozen snapshot and
  remediate via amend/fixup before pushing.

## Tuning the gate

Every lens report ends with `findings: <n>, script-catchable: <n>`, and `gate:lens` logs
both to `.gate/metrics.jsonl`. Read it as cost and value per lens:

- A lens whose findings are mostly script-catchable should hand that check to a linter,
  test, or scanner in the CI template, and add the pattern to its do-not-flag list.
- A lens that rarely finds anything on a kind of change should stop running on it.
- A delta re-review only needs the lenses whose blocking findings were fixed, for one
  round (see [Cycles and Budget](#cycles-and-budget)).

## Enforcement

A versioned pair of Git hooks stops commits that have not passed the gate. Enable
them once per clone:

```bash
npm run gate:install   # core.hooksPath=.githooks + executable bit on both hooks
```

Flow for each push:

```bash
npm run gate:freeze                          # .gate/diff.patch + .gate/manifest.json
# Tier 1 (npm run doctor) + Tier 2 lenses review the frozen diff
npm run gate:lens -- --name <lens> ...       # per lens, see above
npm run gate:pass -- --verdict PASS --lenses security,code
npm run gate:summary                         # paste into the PR body
git commit            # pre-commit verifies when gate.required is set; post-commit consumes
```

`gate:pass` requires an explicit `--verdict PASS` or `--verdict PASS-WITH-CAVEATS` —
there is no default. Keep the `--` before the flags: `npm run gate:pass --verdict PASS`
lets npm swallow `--verdict`, and the command now fails with a usage error instead of
silently recording PASS.

A **risk path** is any staged path under `scripts/`, `.opencode/`, `.github/`, `.githooks/`,
`site/`, `evals/`, `adapters/`, or `templates/ci/`; the root files `install.js`,
`package.json`, `opencode.json`, `opencode.jsonc`, `AGENTS.md`, `.gitleaks.toml`,
`.gitmodules`, or `.npmrc`; any `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, or
`.gitattributes` at any depth; or a staged gitlink (its referenced content is not reviewable
from the superproject diff).

For a **trivial** diff (≤2 entries, no risk paths, and no gitlinks), `npm run gate:quick` chains
`gate:freeze` → `npm run doctor` → `gate:pass --verdict=PASS` in one step. It records
no lenses; a non-trivial diff is refused and pointed at the Tier 2 panel flow.

The hook allows a commit only when `.gate/pass.json` carries a pass verdict whose
`stagedHash` matches the staged tree. The **post-commit** hook consumes the marker
once the commit object exists — an aborted commit (GPG signing failure, editor abort,
hook crash) keeps the approval for a retry, and any successful `git commit` (including
`--no-verify` and empty commits) uses it up. Empty commits (a staged tree identical
to `HEAD`) are exempt and need no marker. `gate:pass` also requires
`.gate/manifest.json` and refuses if the index moved after `gate:freeze`, so a pass
binds only to the snapshot the lenses reviewed.

**The lens requirement is enforced at the tooling layer** (diff classification and
lens *cardinality*); lens *names* remain self-reported, like the verdict itself. A
**non-trivial** diff must record **at least 2 distinct lenses**, including `security`
and `code`, and a large one also `requirements` or a skip reason. Non-trivial means any
risk path (list above) or **more than 2 staged entries**. Path matching is
case-insensitive, a rename counts both sides, and duplicate lens names count once.
`gate:pass` refuses to
write the marker below that, and the hook re-checks the recorded count against the same
rule. A **trivial** diff (≤2 entries, no risk paths, and no gitlinks) may record a Tier 1 pass with no
lenses. A marker written before this rule (no lens list) counts as zero lenses.

`SKIP_GATE=1` is a **per-command** bootstrap/emergency escape hatch - prefix the
single command (`SKIP_GATE=1 git commit ...`). Do **not** export it in a shell
profile or CI job; that would disable the gate for every command.

## Limitations

The pre-commit hook is a **local workflow guardrail, not a security boundary**:

- `.gate/pass.json` is an unsigned, plain-text marker - it can be forged.
- `git commit --no-verify` bypasses the pre-commit check entirely.
- Non-fast-forward `git merge` (the `pre-merge-commit` hook) is outside the
  pre-commit hook's scope.
- If the versioned `post-commit` hook is missing or inert, or the commit is created
  by `git merge` (which runs `post-merge`, not `post-commit`), a pending marker can
  linger; the marker binds the staged **tree** (not a diff against a base), so once
  `HEAD` has moved it could re-approve the same tree. Normally, any successful
  `git commit` — including `--no-verify` and empty commits — consumes a pending
  marker.

It exists for honest-operator discipline, not to stop a motivated bypass. Commits
made with `--no-verify`, or merges that produce a merge commit, must be gated
manually before they reach a shared branch.

## Verify It Worked

```bash
npm run gate:check
```

Reports the gate state for the current diff.

## Related

- [Approval Gates](/approval-gates/) - human-in-the-loop checkpoints.
- [Compatibility](/compatibility/) - the CI validation checks matrix.
