---
title: Deprecation policy
description: How this repository changes a contract that installed projects depend on - levels, windows, and migration steps.
---

This policy covers changes to:

- Agent prompts/behavior guidance (`.opencode/agents/*.md`)
- Agent permissions (`permission`, `permission.skill`, `permission.task`)
- Command frontmatter/routing (`.opencode/commands/*.md`)
- Validation contracts and CI gates (`scripts/validate-*.js`, `evals/harness/**`)

## Change levels

### Level A: patch-safe

Backwards-compatible and low risk.

Examples:

- docs clarifications
- stricter warnings that do not fail CI
- additive guidance without changing defaults

Required actions:

- note in PR summary
- no migration step needed

### Level B: soft deprecation

Behavior remains functional, but replacement path is introduced.

Examples:

- legacy field still accepted but discouraged
- old command token still parsed with warning
- migration compatibility fallback retained
- OpenCode v2 accepts the v1 `subtask` command field as a deprecated alias for `subagent`

Required actions:

1. Document deprecation in `CHANGELOG.md` (Unreleased section).
2. Add explicit migration note in affected docs.
3. Keep compatibility window for **at least one release cycle**.

### Level C: breaking

Defaults or behavior contract changes in a non-compatible way.

Examples:

- removing previously accepted command metadata shape
- changing permission defaults that block previously allowed flows
- removing a compatibility fallback path

Required actions:

1. Announce in `CHANGELOG.md` with `[capability:*]` label.
2. Include a **Migration Guide** section in docs before merge.
3. Provide rollback note in PR template (`Risk & Rollback`).
4. Land with eval/validator coverage updates and passing CI.

## Migration playbook

When introducing Level B/C changes:

1. **Detect scope**
   - List impacted files and workflows.
2. **Dual-run period (if possible)**
   - Accept both old and new forms while warning.
3. **Document replacement path**
   - Provide before/after examples.
4. **Enforce with validation**
   - Promote warnings to errors only after deprecation window.
5. **Cleanup**
   - Remove deprecated path in a clearly labeled follow-up change.

## Pull request checklist for level B and C

- [ ] Changelog entry includes capability label
- [ ] Migration note added to docs
- [ ] Risk level and rollback documented in PR
- [ ] Validator/eval coverage updated
- [ ] `npm run doctor` passes

## Current commitments

- Only `.opencode/agents/` (plural) is read; the singular `.opencode/agent/` is retired.
- Command docs parity is enforced against canonical command frontmatter
- The installer writes OpenCode v1 or v2 config keys (`--target v1|v2|auto`), never both,
  until a future breaking major. See [OpenCode v1 and v2](/opencode-v1-v2-support/).
- Plugin-spec installs are retired (Level B); see
  [OpenCode v1 and v2](/opencode-v1-v2-support/#how-the-kit-is-installed).
- Removed components and their replacements are listed in
  [`DEPRECATIONS.md`](https://github.com/shahboura/agents-opencode/blob/main/DEPRECATIONS.md).
