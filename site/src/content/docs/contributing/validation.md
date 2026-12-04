---
title: Validation and CI
description: The checks this repository runs locally and in CI, and the agent eval harness.
---

`npm run doctor` runs every local check; CI's `validate-doctor` job runs the same command.
Run it before every pull request.

## Checks

| Check | Local command | CI job |
|---|---|---|
| Agent configuration | `npm run validate:agents` | `validate-doctor` |
| OpenCode schema (v1, v2-strict) | `npm run validate:opencode-schema`, `:v2` | `validate-doctor` |
| Command tables match command frontmatter | `npm run validate:commands` | `validate-doctor` |
| Stated counts match the files | `npm run validate:inventory` | `validate-doctor` |
| Docs internal links | `npm run validate:docs` | `validate-doctor` |
| Changelog capability labels | `npm run validate:changelog` | `validate-doctor` |
| Session state contract | `npm run validate:session` | `validate-doctor` |
| Plugin guard tests | `npm run validate:plugin-guards` | `validate-doctor` |
| Context size budgets | `npm run validate:context` | `validate-doctor` |
| Markdown lint | `npm run lint:md` | `validate-doctor` |
| Agent eval harness | `npm run eval:agents` | `validate-doctor`, `validate-agent-evals` |
| Risk level of the changed files (advisory) | CI only | `validate-risk-path` |
| Workflow lint | CI only | `lint-workflows` |
| Docs external links | `npm run validate:docs:external` | `validate-external-links` (scheduled, non-blocking) |

Unreleased changelog bullets start with `[capability:<label>]`.

## Agent eval harness

`npm run eval:agents` checks agent and command contracts without calling a model: the
review agent's read-only permissions and lens markers, command routing and frontmatter,
and skill and task permission invariants. `eval:agents:json` writes
`evals/reports/latest.json`, and `eval:agents:trend` compares it with the baseline in
`evals/fixtures/`. CI uploads both as workflow artifacts. Regression fixtures for the
validators live under `scripts/fixtures/`.

## Runtimes

The validate, publish, and docs workflows use Node 26 on a pinned `ubuntu-26.04` image.
The reusable `review-gate` workflow runs in other repositories on `ubuntu-latest` with
Node 24. `engines` requires Node 24 or newer.

The docs site is Astro Starlight, deployed to Cloudflare Workers on every push to `main`
that touches `site/`:

```bash
npm --prefix site ci
npm --prefix site run build
```
