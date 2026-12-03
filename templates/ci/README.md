# CI review gate

The CI review gate is the enforcing half of the kit. The local `/review-gate` command is
an early warning. Only required CI checks stop a merge.

The kit publishes a reusable workflow,
`shahboura/agents-opencode/.github/workflows/review-gate.yml`. `review-gate.yml` in this
folder is a thin caller of it, pinned to a release.

## Install

1. Write the caller, or copy `review-gate.yml` to `.github/workflows/`:

   ```sh
   npx agents-opencode --ci
   ```

   `--ci` writes `.github/workflows/review-gate.yml` pinned to the installed release,
   never overwrites an existing file, and prints the steps below. Its last line is a
   hash of the file with the pinned ref left out. `--update` moves the pinned tag only
   while that hash still matches, so an edited or hand-copied file is left alone.
2. Add an `ANTHROPIC_API_KEY` repository secret. For another provider, set the `model`
   and `model-api-key-env` inputs and pass that key as `model-api-key`.
3. Keep the pinned ref current with Dependabot (below). Pin a full commit SHA with the
   version in a trailing comment if you want a moved tag to be unable to change what runs.

## Inputs

Set them under `with:` in the caller.

| Input | Default | Purpose |
|---|---|---|
| `run-checks` | `true` | `npm ci`, then `npm run lint` and `npm test` when present. |
| `run-secrets` | `true` | gitleaks over the history. |
| `run-dependencies` | `true` | `npm audit --audit-level=high`. |
| `run-semgrep` | `true` | Semgrep. |
| `run-ai-review` | `true` | The `gatekeeper` agent, after the jobs above pass. |
| `semgrep-config` | `p/default` | `semgrep scan --config` value. |
| `node-version` | `24` | Node.js for the `checks` job. |
| `fail-on` | `critical` | `changes-requested` also fails when the judge requests changes. |
| `model` | `anthropic/claude-sonnet-5-5` | Model the gatekeeper runs on. |
| `model-api-key-env` | `ANTHROPIC_API_KEY` | Variable the provider reads the key from. |
| `kit-version` | the workflow's release | Kit version the AI review installs. |

Secrets: `model-api-key` (required while `run-ai-review` is on) and `gitleaks-license`
(organization repositories only). If your stack is not npm, set `run-checks: false` and
add your own lint and test job beside the call.

The AI review installs the kit at a pinned version, so the reviewer's agents come from
the kit and not from the pull request under review.

## Dependabot

Add a `github-actions` entry to `.github/dependabot.yml`. It bumps the caller's tag (or a
SHA with its version comment) like any other action:

```yaml
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

## Branch protection

On the default branch, under Settings > Rules (rulesets) or Branches:

- Require a pull request before merging, with at least one human approval.
- Require these status checks: `review-gate / checks`, `review-gate / secrets`,
  `review-gate / dependencies`, `review-gate / semgrep`, and `review-gate / ai-review`.
  The prefix is the caller's job id. A self-hosted copy reports bare job names.
- Require branches to be up to date before merging.
- Block force pushes and deletion.
- Do not allow bypassing the rules, admins included, unless you accept that hole.

## Rollout

- **Start:** `ai-review` fails only on critical findings. Everything else is a comment.
- **Tighten:** once a few weeks of PR comments show few false positives, also fail when
  the judge requests changes (any critical or high finding): set `fail-on:
  changes-requested`.
- **Tune:** when a lens keeps reporting findings a script could catch, add that script
  to a deterministic job and add the pattern to the lens's do-not-flag list.

## Limits

- Fork PRs get a read-only token and no secrets, so `ai-review` cannot run on them.
  Review fork PRs by hand, or run the review from a trusted branch.
- A pull request can edit the caller itself. Required checks still have to pass, but
  review changes to `.github/workflows/` as carefully as code.
- The model reads PR content. The `gatekeeper` agent has no shell or web access and can
  write only `.gate/outcome.txt`, and the job restores `.opencode/`, `opencode.json`,
  `opencode.jsonc`, `AGENTS.md`, `CLAUDE.md`, `.claude/`, and `.agents/` from the base
  branch so a PR cannot loosen them. `gatekeeper` and `review` cannot read `.git/`
  (their `grep` has no path rule, so `persist-credentials: false` is what keeps the
  token out of it). Keep the job's permissions as narrow as they are here.
- The AI verdict is advisory evidence, not proof. The model decides the outcome, so
  text in the diff can try to talk it into approving. Its tools cannot run commands or
  reach the web, and the outcome starts as a failure, but nothing checks the verdict
  itself. Keep the deterministic jobs required and require a human approval in branch
  protection.
- A PR controls its own `.gate/plan.md`, so the requirements lens judges it against the
  author's stated plan. Review the plan itself as part of the PR.

## Self-hosted alternative

To run the gate without calling the kit's workflow, copy this to
`.github/workflows/review-gate.yml` instead. It reviews with the base branch's own agent
config, so install the kit in the repository (`npx agents-opencode --project .`) and
commit `.opencode/`. Pin every action to a full commit SHA, and adjust the `checks` job
to your stack. To tighten it, add the `changes-requested` check from the reusable
workflow's last step.

```yaml
# Review gate for pull requests. Copy to .github/workflows/review-gate.yml.
#
# Deterministic jobs decide everything a script can decide. The AI review runs
# the `gatekeeper` agent (no shell, no web, writes only .gate/outcome.txt), which
# dispatches the `review` lenses and a judge, posts one PR comment, and fails on
# critical findings. A missing or malformed outcome fails the job. Make the jobs
# required checks in branch protection (see templates/ci/README.md); a local hook
# alone can be bypassed.
#
# Pin before use: replace each `@vN` / `@latest` with a full commit SHA and keep
# the version in a trailing comment, so a moved tag cannot change what runs.
name: review-gate

on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]

permissions:
  contents: read

concurrency:
  group: review-gate-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint --if-present
      - run: npm test --if-present

  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0
      - uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

  dependencies:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: npm audit --audit-level=high

  semgrep:
    runs-on: ubuntu-latest
    container:
      image: semgrep/semgrep
    steps:
      - uses: actions/checkout@v6
      - run: semgrep scan --config p/default --error --metrics=off

  ai-review:
    # Spend model tokens only after the cheap checks pass, and never on drafts.
    needs: [checks, secrets, dependencies, semgrep]
    if: github.event.pull_request.draft == false
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: read
      issues: write # PR comments go through the issues API
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0
          persist-credentials: false # keep the token out of .git/config
      - name: Freeze the review patch
        env:
          BASE_SHA: ${{ github.event.pull_request.base.sha }}
        run: |
          mkdir -p .gate
          git diff --no-color --diff-filter=d "$BASE_SHA"...HEAD -- . \
            ':(exclude,glob)**/package-lock.json' ':(exclude,glob)**/yarn.lock' ':(exclude,glob)**/pnpm-lock.yaml' \
            > .gate/review.patch
          git diff --name-only --diff-filter=D "$BASE_SHA"...HEAD > .gate/deleted.txt
          if [ ! -s .gate/review.patch ]; then
            git diff --no-color "$BASE_SHA"...HEAD > .gate/review.patch
          fi
      - name: Use the base branch's agent config
        # The PR could change the agents, their permissions, or AGENTS.md, through any
        # project config or instruction file OpenCode loads (opencode.json, opencode.jsonc,
        # .opencode/, CLAUDE.md, .claude/ and .agents/ skills).
        # Review it with the configuration already on the base branch; a file the base
        # lacks is deleted. Also drop any outcome file the PR carries.
        env:
          BASE_SHA: ${{ github.event.pull_request.base.sha }}
        run: |
          for p in .opencode opencode.json opencode.jsonc AGENTS.md CLAUDE.md .claude .agents; do
            rm -rf "$p"
            git checkout "$BASE_SHA" -- "$p" 2>/dev/null || true
          done
          rm -f .gate/outcome.txt
          test -f .opencode/agents/gatekeeper.md || { echo "::error::base branch has no gatekeeper agent"; exit 1; }
      - uses: anomalyco/opencode/github@latest
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        with:
          model: anthropic/claude-sonnet-5-5
          agent: gatekeeper
          use_github_token: true
          prompt: Run the review gate on this pull request.
      - name: Fail on critical findings
        run: |
          if ! grep -Eq '^outcome: *(approve|approve-with-comments|changes-requested) *$' .gate/outcome.txt 2>/dev/null \
            || ! grep -Eq '^critical: *[0-9]+ *$' .gate/outcome.txt \
            || [ "$(grep -c . .gate/outcome.txt)" -ne 2 ]; then
            echo "::error::review produced no valid outcome file"
            exit 1
          fi
          cat .gate/outcome.txt
          if grep -Eq '^critical: *0*[1-9]' .gate/outcome.txt; then
            echo "::error::critical review findings"
            exit 1
          fi
```
