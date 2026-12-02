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
- **Tighten:** once a few weeks of PR comments show few false positives, fail on `high`
  as well.
- **Tune:** when a lens keeps reporting findings a script could catch, add that script
  to a deterministic job and add the pattern to the lens's do-not-flag list.

## Limits

- Fork PRs get a read-only token and no secrets, so `ai-review` cannot run on them.
  Review fork PRs by hand, or run the review from a trusted branch.
- The model reads PR content. The `gatekeeper` agent has no shell or web access and can
  write only `.gate/outcome.txt`, and the job restores `.opencode/`, `opencode.json`,
  `opencode.jsonc`, and `AGENTS.md` from the base branch so a PR cannot loosen them. Keep the job's permissions
  as narrow as they are here.
- A PR controls its own `.gate/plan.md`, so the requirements lens judges it against the
  author's stated plan. Review the plan itself as part of the PR.
