# OpenCode Agents Repository

A review and gate kit for OpenCode.ai: it specifies, enforces, and reviews AI-written
changes. It is not an agent framework; code is written by the host's own agents.

## Project Structure

- `.opencode/agents/` - agent configurations (canonical path)
- `.opencode/instructions/` - reference instructions (loaded on demand)
- `.opencode/skills/` - skills (loaded on demand via the `skill` tool)
- `.opencode/commands/` - command entry points (`subtask` routes)
- `scripts/` - installer, validators, review gate
- `site/src/content/docs/` - documentation site (Astro Starlight, Cloudflare Workers)

## On-Demand References

- **Skill activation:** each agent's inline Skill Activation Policy; catalog in `.opencode/skills/`.
- **Agent roster and permissions:** `.opencode/agents/`.
- **Review gate:** `site/src/content/docs/contributing/gate.md` (this repo), `review-gate.mdx` (users).
- **Adoption plan:** `PLAN.md`.
- **Deferred work:** GitHub issues (P1/P2/P3 in the title); `BACKLOG.md` is the index plus
  the OpenCode v1/v2 migration plan.
- **Session history:** `MILESTONES.md`.

## Quality Requirements

Run `npm run doctor` before committing. It aggregates lint, test, schema, docs,
install, and gate checks. `CONTRIBUTING.md` documents the review gate and release flow.

## Review Gate Roles

- Agents run the lenses, record each with `gate:lens` using the first-round finding counts,
  then record `gate:pass`.
- The PR body includes the `gate:summary` block.
- The user approves by merging. On a PR whose summary says `Risk path: read the diff`, they
  read the diff first.
- Never replace first-round counts with the zeros of a clean re-review.
- The local pre-commit gate is opt-in (`git config gate.required true`). CI plus the merge
  is the gate.

## Session State

- **Start:** read `state/session-state.json` (it supersedes `handoff/latest.md`; read the handoff only when state is absent).
- **Finish:** refresh state, regenerate the handoff packet, and log a milestone in
  `MILESTONES.md` (format and rules are at the top of that file). Present for approval.
