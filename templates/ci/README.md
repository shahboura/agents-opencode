# CI review gate

`review-gate.yml` is the enforcing half of the kit. The local `/review-gate` command is
an early warning. Only required CI checks stop a merge.

## Install

1. Copy `review-gate.yml` to `.github/workflows/`.
2. Pin every action to a full commit SHA, with the version in a comment.
3. Add an `ANTHROPIC_API_KEY` repository secret, or switch `model` and the key to your
   provider.
4. Adjust the `checks` job to your stack's lint and test commands.

## Branch protection

On the default branch, under Settings > Rules (rulesets) or Branches:

- Require a pull request before merging.
- Require these status checks: `checks`, `secrets`, `dependencies`, `semgrep`, and
  `ai-review`.
- Require branches to be up to date before merging.
- Block force pushes and deletion.
- Do not allow bypassing the rules, admins included, unless you accept that hole.

## Rollout

- **Start:** `ai-review` fails only on critical findings. Everything else is a comment.
- **Tighten:** once a few weeks of PR comments show few false positives, also fail when
  the judge requests changes (any critical or high finding). Replace the last `if` block
  of the "Fail on critical findings" step with:

  ```sh
  if grep -Eq '^critical: *0*[1-9]' .gate/outcome.txt \
    || grep -Eq '^outcome: *changes-requested *$' .gate/outcome.txt; then
    echo "::error::review requested changes"
    exit 1
  fi
  ```

- **Tune:** when a lens keeps reporting findings a script could catch, add that script
  to a deterministic job and add the pattern to the lens's do-not-flag list.

## Limits

- Fork PRs get a read-only token and no secrets, so `ai-review` cannot run on them.
  Review fork PRs by hand, or run the review from a trusted branch.
- The model reads PR content. The `gatekeeper` agent has no shell or web access and can
  write only `.gate/outcome.txt`, and the job restores `.opencode/`, `opencode.json`,
  `opencode.jsonc`, `AGENTS.md`, `CLAUDE.md`, `.claude/`, and `.agents/` from the base
  branch so a PR cannot loosen them. `gatekeeper` and `review` cannot read `.git/`
  (their `grep` has no path rule, so `persist-credentials: false` is what keeps the
  token out of it). Keep
  the job's permissions as narrow as they are here.
- The AI verdict is advisory evidence, not proof. The model decides the outcome, so
  text in the diff can try to talk it into approving. Its tools cannot run commands or
  reach the web, and the outcome starts as a failure, but nothing checks the verdict
  itself. Keep the deterministic jobs required and require a human approval in branch
  protection.
- A PR controls its own `.gate/plan.md`, so the requirements lens judges it against the
  author's stated plan. Review the plan itself as part of the PR.
