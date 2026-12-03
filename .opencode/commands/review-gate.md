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
6. **Record.** If the project has a `gate:lens` script, save each lens's report to a file
   and record it with
   `npm run gate:lens -- --name <lens> --verdict PASS|FAIL --findings <n> --fixed <n> --high <n> --model <id> --script-catchable <n> --report <file>`.
   Use the first-round counts: `--findings` is what the lens raised, `--fixed` what you
   fixed since, `--high` the high or critical findings still open. A clean lens needs
   a `checked:` line in its report; every finding row needs a `file:line` and a
   failure scenario, and the row count must equal `--findings`. `gate:pass` and
   `gate:summary` refuse a report that breaks these rules. `gate:lens` keeps one file per
   lens and overwrites it, and a re-freeze makes the old file stale. So after a fix and
   re-freeze, re-record that lens with its **first-round** table, `--findings` and
   `--fixed` (the findings were raised and fixed); never with the zeros of a clean
   re-review.
7. **Pass and summary.** If `package.json` defines `gate:pass` and `gate:summary`,
   record the pass with `npm run gate:pass -- --verdict PASS --lenses <names>`, then run
   `npm run gate:summary` (it also writes `.gate/summary.md`) and paste its output into
   the PR body. Otherwise skip this step, and say in step 8 that no pass was recorded.
   If the project has `scripts/gate/` but not these scripts, report that as a failure.
8. **Report.** Show the outcome (the judge's, or your merge of 2 lenses), the merged findings, and per lens: findings,
   script-catchable findings, and tokens if known. For each script-catchable finding,
   name the check that should catch it next time. Without `gate:summary`, also say
   whether security-relevant paths changed; if they did, tell the user to read the diff.

## Cycles

Fix findings, re-stage, and re-freeze. A delta review re-runs, for one round, only the
lenses whose blocking findings were fixed: `critical` or `high` findings, or the
findings behind a `changes-requested` outcome. Fixes for other `medium` and `low`
findings need no delta round. A second delta round runs only when the new changes touch
a security-relevant path, which `gate:freeze` reports (the list is `SECURITY_PATH_RULES`
in `scripts/gate/lib.js`). After that, stop and ask the user how to proceed. Do not run
another round unasked.

The user's decision is the merge. Where the gate scripts exist, the agent also records
the evidence and the pass, and when the summary starts with `Risk path: read the diff`,
says so in the PR so the user reads the diff rather than merging from the summary. The
local pre-commit hook enforces the pass only where `git config gate.required true` is set.
