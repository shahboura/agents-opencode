---
title: Approval gates
description: When an agent working in this repository must stop and ask before acting.
---

Agents working in this repository use this rubric before an action that changes it.

## Risk levels

| Level | What it covers | Approval |
|---|---|---|
| Low | Reversible, with no security or release impact: docs wording, refactors, tests, formatting | Not required |
| Medium | Operational or policy impact that can be undone: workflow edits, permission changes that deny nothing new | Before applying |
| High | Security-sensitive, destructive, or external: deleting files, changing secrets files, releasing | Before running anything |

## Always ask first

Ask for explicit approval before a change that touches:

1. CI workflows (`.github/workflows/**`).
2. Permissions or policy: agent, skill, or task permissions.
3. Destructive file operations: bulk deletes or moves, force-overwrites, history rewrites.
4. Releases: tagging, publishing, deploying.
5. Secrets: `.env*`, keys, certificates, tokens, credentials.

Approval is a clear yes in the current thread ("Approved", "Proceed"). Silence or implied
intent does not count. Without it, do only safe work (analysis, plans, draft patches),
and ask with the risk level, the affected files or commands, the expected impact, and
the rollback plan.

## Automated risk read-out

The CI `validate-risk-path` job computes a risk level from the changed files and
reports whether the PR template's `Risk level` acknowledges it. This check is
**advisory**: it prints the computed risk but never blocks a merge. Enforcement of
the rubric above stays with the agent and the reviewer.
