---
description: Run the local review gate on staged changes - freeze, checks, a risk-tiered lens panel, and a judge when 3+ lenses run
agent: build
subtask: false
---

# Review Gate

Local early warning before a commit or PR. CI runs the same lenses on the PR and is the
real enforcement; this command catches problems sooner and costs less to fix.

Scope: staged changes. Extra lenses or notes: $ARGUMENTS

## Steps

1. **Freeze.** If `package.json` has a `gate:freeze` script, run `npm run gate:freeze`.
   Otherwise write the snapshot yourself:
   - `.gate/review.patch`: `git diff --cached --no-color --diff-filter=d -- . ':(exclude,glob)**/package-lock.json' ':(exclude,glob)**/yarn.lock' ':(exclude,glob)**/pnpm-lock.yaml'`
   - `.gate/deleted.txt`: `git diff --cached --name-only --diff-filter=D`
   - If `review.patch` comes out empty (only lockfiles or deletions are staged), write
     the full `git diff --cached --no-color` to it instead.

   If nothing is staged, stop and say so.
2. **Checks.** Run every `- run:` line in `.gate/plan.md` `## Checks` and compare with its
   `- expect:` line. If there is no plan, run the project's lint and test commands. A
   failed check ends the gate: report it and stop. A lens must never be asked to judge
   what a script already decides.
3. **Pick lenses.** Each lens run costs about the same whatever the diff size, so run
   only the lenses the change calls for. `gate:freeze` prints the size band, the panel,
   and whether security-relevant paths changed; use its output. Without `gate:freeze`,
   a diff is large with more than 12 files, more than 600 changed lines, or any binary
   file.
   - **Always:** `security` and `code`. For a small or medium diff, these two are enough.
   - `requirements`: when the diff is large, or when `## Acceptance` has a criterion no
     `## Checks` command decides (a behavior, wording, or scope judgment). Skip it when
     every criterion is mechanical.
   - `architecture`: when it changes a shared module (code other modules import) or a
     public contract (CLI flags, exit codes, exported functions, file formats, agent
     permissions).
   - `ponytail`: when it adds files, options, flags, or abstractions.
   - `ux-responsive`: when it changes UI.
   - Any lens named in the scope line.
4. **Dispatch.** Start one `@review` task per lens, all at once. Each brief carries only
   that lens's row from the Lenses table in `.opencode/agents/review.md`, the paths
   `.gate/review.patch` and `.gate/deleted.txt`, `.gate/plan.md` if present, and any
   surfaces or files the lens needs (for example, the callers of a changed function).
   Tell the lens not to read other lens rows or unrelated files. Pass nothing else: the
   reviewer works from the files, not from your summary.
5. **Judge.** Only with 3 or more lenses, start one more `@review` task with lens
   `judge` and the lens reports. With 2 lenses, merge them yourself: dedupe, keep the
   highest severity, and take the outcome from the severity column by the judge's
   rules (any `critical` or `high` row means `changes-requested`, even under a lens
   `Verdict: PASS`).
6. **Record.** If the project has a `gate:lens` script, record each lens with
   `npm run gate:lens -- --name <lens> --verdict PASS|FAIL --findings <n> --script-catchable <n>`
   using the counts from the lens's report.
7. **Report.** Show the outcome (the judge's, or your merge of 2 lenses), the merged findings, and per lens: findings,
   script-catchable findings, and tokens if known. For each script-catchable finding,
   name the check that should catch it next time.

## Cycles

Fix findings, re-stage, and re-freeze. A delta review re-runs, for one round, only the
lenses whose blocking findings were fixed: `critical` or `high` findings, or the
findings behind a `changes-requested` outcome. Fixes for other `medium` and `low`
findings need no delta round. A second delta round runs only when the new changes touch
a security-relevant path, which `gate:freeze` reports (the list is `SECURITY_PATH_RULES`
in `scripts/gate/lib.js`). After that, stop and ask the user how to proceed. Do not run
another round unasked.

Never record a gate pass or commit on your own: the user approves both.
