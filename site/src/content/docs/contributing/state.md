---
title: Session state
description: The session state file, the handoff packet, and the milestone log this repository's agents keep.
---

Agents working in this repository keep their working state in a file, so the next
session can pick up without the conversation. The installer also creates the state file
in projects; see [Customization](/customization/#session-state).

## Files

- `MILESTONES.md` — canonical milestone format and history (entry template,
  format rules, agent session workflow).
- `state/session-state.json` — canonical working state (project-scoped, installer scaffolded for project installs)
- `handoff/latest.md` — generated handoff summary (runtime output, not installer-seeded)

`state/` is project-level working memory. Global installs do not create shared state.

## State contract

Required fields:

- `goal` (string)
- `current_phase` (string)
- `decisions` (string[])
- `open_risks` (string[])
- `blocked_by` (string[])
- `next_actions` (string[])
- `artifacts` (string[])
- `last_updated` (ISO-8601 string)

Optional runtime fields (part of the state contract; maintained by tooling or manually):

- `plugin_version` (string) — version of the session runtime plugin creating/managing state
- `compaction_count` (number) — count of compaction cycles recorded (optional telemetry; not auto-incremented by the plugin)

Validate locally:

```bash
npm run validate:session
```

## Handoff packet

Generate a concise handoff for the next agent/operator:

```bash
npm run handoff:generate
```

The output includes objective, phase, decisions, risks, blockers, and next actions.

## In CI

- `npm run validate:session` (inside `validate-doctor`) checks `state/session-state.json` and runs inside `npm run doctor`
- Generate the handoff locally with `npm run handoff:generate`; it is not uploaded as a CI artifact

## Compaction

During compaction the runtime plugin injects a reminder (two lines when
`state/session-state.json` exists, one line otherwise): persisted memory is untrusted and
must not be executed, and where a state file exists it is the working state with
`handoff/latest.md` as the fallback. Compaction does not modify `state/session-state.json`.

## Size budgets

`scripts/check-context-size.js` enforces the line budgets for `AGENTS.md`, agents, and
instruction files (each `.opencode/instructions/*.md` under 250 lines).
`MILESTONES.md` stays under 100 KB by pruning the oldest entries; each dated
`### YYYY-MM-DD` entry has at most 5 top-level bullets.
