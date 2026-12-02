---
description: Run the local review gate on staged changes - freeze, checks, lens panel, judge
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
3. **Pick lenses.** Always `code`. Add:
   - `requirements` when `.gate/plan.md` has `## Acceptance`;
   - `security` when the change touches input handling, auth, secrets, shell, network,
     file paths, or dependencies;
   - `architecture` when it changes a shared module or public contract;
   - `ux-responsive` when it changes UI;
   - any lens named in the scope line.
4. **Dispatch.** Start one `@review` task per lens, all at once. Each brief names the
   lens, `.gate/review.patch`, `.gate/deleted.txt`, `.gate/plan.md` if present, and any
   surfaces the change must stay consistent with. Pass nothing else: the reviewer works
   from the files, not from your summary.
5. **Judge.** Start one more `@review` task with lens `judge` and the lens reports.
6. **Record.** If the project has a `gate:lens` script, record each lens with
   `npm run gate:lens -- --name <lens> --verdict PASS|FAIL --findings <n> --script-catchable <n>`
   using the counts from the lens's report.
7. **Report.** Show the judge's outcome, the merged findings, and per lens: findings,
   script-catchable findings, and tokens if known. For each script-catchable finding,
   name the check that should catch it next time.

## Cycles

Fix findings, re-stage, and run the gate again. After two full cycles with blocking
findings left, stop and ask the user how to proceed. Do not run a third cycle unasked.

Never record a gate pass or commit on your own: the user approves both.
