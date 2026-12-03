# Milestones

Session history for this repository, newest first. `AGENTS.md` points here; agents
append new entries at task completion.

## Format

```markdown
### YYYY-MM-DD HH:MM - [Brief Task Description]
**Agent:** [agent-name]
**Summary:** [What was done]
- Key decisions, files changed, patterns used
- Lessons learned for future sessions
```

Rules:

- Date/time to minute precision; newest first (prepend).
- 3-5 bullets per entry; skip trivial edits.
- Keep the file under 100 KB by pruning the oldest entries.

### 2026-12-03 00:30 - Trimmed to a review and gate kit

**Agent:** claude-code
**Summary:** Removed the agent-framework layer and added the gate pieces: `/review-gate`, a filtered review patch, a lens metrics log, and a CI template.
- Removed agents orchestrator, codebase, planner, docs; 10 commands; 18 skills (all language skills plus security-audit, ux-responsive, refactoring, adr, api-documentation, project-bootstrap, codebase-discovery, sql-migrations). UX and code-smell references moved to `.opencode/instructions/review/`.
- `@review` rewritten: per-lens flag / do-not-flag table, a `Script?` column, a judge mode with approve / approve-with-comments / changes-requested. `gate:freeze` writes `.gate/review.patch` (no deletions or lockfiles) and `deleted.txt`; `gate:lens` appends to `.gate/metrics.jsonl`.
- `templates/ci/review-gate.yml`: deterministic jobs first, then the OpenCode action (`use_github_token`, `agent: build`) runs the lenses and fails only on critical findings.
- Dead code trimmed: the language filter and its tests, the planner and orchestrator eval rules and fixtures, shell-matcher tests with no shell agent left, `legal_reviews` state. Fail-closed backup coverage moved to `pruneRemovedSkills`.
- Gate: cycle 1 (full patch, 4 lenses) 426k tokens, 18 findings, 13 script-catchable; cycle 2 (delta, a quarter of the lines) 356k, 5 open. Fixes added the `gatekeeper` CI agent, a scoped mode for `@review`, retired agent/command pruning on upgrade, and `validate-removed-refs` in doctor. The last four small fixes (opencode.jsonc restore, no web for review, fallback docs, agent card) were applied without a third cycle, by user decision.
- Lesson: requirements-lens findings were all stale references both rounds, now a script; delta reviews need fewer lenses, not just a smaller patch.

### 2026-12-02 18:00 - Content tools reworked; em-advisor and legal-advisor removed

**Agent:** claude-code
**Summary:** Dropped em-advisor and legal-advisor, made blogger skill-only, split career-writing out, and tightened brutal-critic's rubric.
- Removed agents em-advisor, legal-advisor, blogger; skill legal-advisor; commands `/1-on-1-prep`, `/legal-review`; em-advisor meeting instructions. Pattern 4 is retired but keeps its number.
- `/blog-post` now targets the built-in `build` agent; the agent, schema, and eval validators accept built-in `build`/`plan`/`general` as command targets.
- brutal-critic: concrete per-band rubric anchors, required target reader and goal, verdict mapped to Overall score, no `hidden`/`steps`, different-model guidance.
- blogger: trigger-style description, expanded anti-slop rules, `scripts/slop-check.mjs` word-level checker; career content moved to the new `career-writing` skill with a no-invented-metrics rule.
- Gate review (fresh-context reviewer) caught stale "Ten agents" counts the inventory check missed; the validator now reads number words and getting-started.mdx. Also fixed: slop-check curly apostrophes, fence matching, exit 2 on read errors; a shared built-in agent list with tests for both sides.
- Doctor: all checks pass except gate tests (Windows symlink EPERM, also fails on main) and two checks tripped by the untracked benchmark folder.

### 2026-11-03 12:30 - Pruned plugin to guard + context; installer and CI fixes

**Agent:** orchestrator
**Summary:** Trimmed the plugin layer to verified behavior, retired plugin-spec installs, fixed installer lifecycle bugs, and consolidated CI around doctor.
- Plugin 715→281 lines; guards 1,000→744; `pack-skills.mjs` deleted. Kept the secret-read guard and a two-line context block (v1 compaction / v2 context; state pointer only when the state file exists).
- v2.2.5 sends `input.path` for reads; the guard now accepts both `path` and `filePath` and fails closed across keys. Live smoke on v2.2.5 blocked read + shell and allowed a README read; v1.19.2 blocked the read and allowed README.
- Installer: preserves a user `AGENTS.md` on uninstall, prunes installer-managed dev artifacts, retains orphaned managed files for uninstall, deletes test-only target exports; same-target plugin-entry test.
- CI 448→198 lines and 15→6 jobs around `validate-doctor`; graph check is strict; doctor has per-check timeouts and no `process.exit` truncation.
- Docs support matrix rewritten; plugin-spec retirement documented; v2 claims limited to observed guard and context-block behavior.

### 2026-11-02 22:27 - v2 runtime hooks exercised; docs claims corrected

**Agent:** orchestrator
**Summary:** Verified on this host (OpenCode 2.2.5) that the pack's guard and shell-env hooks fire, then corrected every doc that said hooks were unexercised.
- Secret-read guard blocked a `.pem` read on deepseek-v4.1-flash and claude-haiku-5-5; a README read succeeded as the negative control.
- `shell.env` injected `AGENTS_OPENCODE_VERSION` (4.3.2 on the installed copy; repo at 4.3.3) into the shell on both models.
- Remaining gaps: event stream (`session.error`), `experimental.session.compacting`, plugin-spec skill delivery, and `--target auto` detection.
- Fixed the support page's stale paragraph and bold lead, `llms.txt`, README, and the three other site pages; the landing line now shows green/amber state dots.

### 2026-11-01 11:08 - Shell secret-guard false positives fixed (PR #167)

**Agent:** orchestrator
**Summary:** Diagnosed and shipped a guard fix that stopped grep/sed/awk pattern text from being treated as a secret path; merged to main as 6b64297 via PR #167.
- Root cause: the shell scan path-checked the first positional of `cat`-class verbs, so `process.env`, `event.key`, regex patterns, and heredoc prose blocked real work.
- Fix: pattern/script operands are text; option values are consumed (`-e/-f/--file/--include/--exclude-from`, `-A/-m`, awk `-E/-i/--exec/-e/--source`); quoted options are peeled; wrapped `sh -c`/`eval` bodies fall back to the conservative naive parse; `$(...)` bodies are rescanned.
- Review: six lens rounds; three real bypasses fixed (quoted-literal override, wrapped empty pattern, quoted option), two lens FAIL claims disproven by base-vs-patched execution. Gate recorded security PASS + code PASS; requirements skipped with cycle-2 rationale.
- Ops: work isolated in a git worktree after a concurrent session switched the shared checkout; global install refreshed and live-verified; graph rebuilt (1,413 nodes) and matches 6b642971.
- Lesson: reproduce lens findings against base before fixing, and test option-level cases — verb-level tests miss `-f`, `-e`, `-A`, and quoted forms.

### 2026-11-01 09:54 - Context-footprint pruning pass (duplicate instruction text)

**Agent:** orchestrator
**Summary:** Measured the pack's context surfaces, deleted duplicated prose from six agent files and the session state, and fixed the one structural duplication behind the startup read.
- Model: only one agent prompt is live per session, so identical prose in two different agent files costs nothing; the hot surfaces are the active agent body, `AGENTS.md`, the 28 skill descriptions (8.7 KB), `state/session-state.json`, and the handoff (fallback only, no longer read at startup).
- Pruned: orchestrator step 4 states the fetch budget in place (repo/local docs first, fetch each source once); routing, `codebase-discovery`, and reference-pointer duplicates collapsed; `review.md`'s three no-shell copies reduced to one sentence plus a reporting rule in Diff access; five superseded or duplicated state decisions dropped (v2 translation claim, adapter-required, e2e warm-up fact, GitHub-Pages rationale, split Astro entry) and two rewritten in place (compaction keys, docs host).
- Structural fix: `AGENTS.md`, the six agent files, and the plugin's injected reminder now make state the session-start source and the handoff its fallback - reading both re-rendered the same 14 KB every session. Hot startup read for the orchestrator persona: 50,524 -> 34,335 B (-32%, catalog included); agent bodies -815 B (orchestrator 198/200 lines), AGENTS.md -49 B after dropping a duplicated MILESTONES pointer, state -841 B, handoff -908 B.
- Declined with reasons: skill reference files (all six "unreferenced" files are linked one level up from a reference index), skill descriptions (max 36 words against the 409-word target), `BACKLOG.md` (rewritten on the queued `docs/backlog-issue-index` branch), `MILESTONES.md` pruning (13 KB against a 100 KB cap), cross-file agent duplication (free per the model above).

### 2026-10-25 01:23 - Priority follow-ups: shell guard hardening, effort scaling, drill artifacts

**Agent:** orchestrator
**Summary:** Merged latest main into the stale `fix/priority-followups` work, evaluated it, fixed the blocking findings, and shipped one gated commit (4dc6388, 15 files).
- Guard: quoted redirect targets, `dd if=`, `cp`/`mv`/`ln` target-directory forms, quoted compounds, backticks, simple `$(...)` reads, and versioned/quoted interpreter names; interpreter detection keys on the command word so commit messages stay allowed; tests carry a ReDoS timing bound.
- Review gate: two panel rounds caught that the first harness fix still failed open (agent-written `.git/config` executed via fsmonitor/filter on host git). Final design copies `.git` to a harness-owned dir in `$TMPDIR`, rewrites the config, neutralizes the global config, and never touches `$WORK/.git`.
- Docs: effort scaling expressed in staged entries to match `gate/lib.js`; the docs-only skip is capped at two entries; root risk files synced; compatibility and headless notes corrected.
- Evals: artifacts captured before the redaction exit, ignored paths listed, capture failure exits 3; `validate-docs` skips `evals/transcripts`; record and backlog rows corrected.
- Lesson: restoring a copied config is not isolation — run untrusted-repo git against a separate git dir. Graph: code graph refreshed; doc re-extraction is blocked by graphify's semantic shrink guard, so the complete graph was kept.

### 2026-10-22 05:46 - Permission-fatigue diagnosis validation + agent/skill hardening

**Agent:** orchestrator
**Summary:** Independently validated the headless "prompt approval fatigue" diagnosis against two real sessions, corrected the premise, and shipped the evidence-backed fixes.
- Validation correction: the static 99% allowlist statistic is not the ask rate. Actual asks were 77 (75 Allow always, 2 reject), and 168 saved project rules already covered edit/shell. `agents.<id>.permissions` cannot override pack markdown; saved approvals can override an `ask`, while the saved-rule/`deny` interaction remains untested (PERM-2).
- Security: all 10 agents now deny `.env`/`.env.*`/`.envrc` reads after their read grant, with template allows; the runtime guard covers `read` and `grep` paths; env-prefixed test-runner allows were evaluated and intentionally left as `ask` (leading `*` allows were too broad); the review gate freezes `.gate/diff.patch` via `gate:freeze` (manual: `git add -N . && git diff HEAD > .gate/review.patch`), lenses read the brief path, PARTIAL/`INSUFFICIENT_DIFF` lenses are re-dispatched, and review/codebase/orchestrator step budgets were raised.
- Pruning/portability: trimmed duplicated blogger/brutal-critic/legal-advisor prose, lightweight `adr`, removed human-team rollout from `refactoring`, fixed `go`/`sqlfluff` non-blocking validators, host-specific `ui-ux-pro-max` path, and maintainer notes.
- Tests: new `scripts/agent-permissions.test.js` + fail-closed `read`/`.env` validator check; fixed the npm 11 `pack --json` shape in `test-npx-integrity.js`; `npm run doctor` 25/25.
- Lesson: validate permission claims against saved rules and the resolved host rule array; a static allowlist ratio is not a prompt count. Config agent rules are inert against pack markdown; the working lever is Allow always plus a `deny` floor.

### 2026-10-18 12:53 - Installer cleanup advice hardening (symlink-safe removal)

**Agent:** orchestrator
**Summary:** Follow-up to the global split-warning fix; gated PASS after a 2-cycle lens panel on `fix/installer-cleanup-advice`.
- Symlink cleanup now warns "no trailing slash": `rm -rf <link>/` follows the link and deletes the target; docs name `unlink` and `cmd /c rmdir` (no `/s`).
- Real-directory cleanup no longer says "remove the old files": move aside or uninstall with `--uninstall --global` after clearing `XDG_CONFIG_HOME` (targets legacy, backs up, prunes).
- Review caught the manifest-only route (does not clear detection / bypasses backups) and the PowerShell `rmdir` alias hazard; both fixed in cycle 2.
- Lesson: for cleanup advice, require a command-level data-loss repro; "not its target" is not enough when a trailing slash changes behavior.
- Also ignored local `graphify-out/` in git and markdownlint, and added the graphify usage note to AGENTS.md.

### 2026-10-18 07:15 - v2 host-coexistence: skill allow-all, narrowed shell allowlist, overlay + validator fixes

**Agent:** orchestrator
**Summary:** Shipped OpenCode v2 host coexistence on `feat/v2-host-coexistence` (commit 15c47d8), gated PASS-WITH-CAVEATS after a 2-cycle multi-lens review (4 lenses + 3-lens delta) and container e2e.
- Skill policy: pack agents allow all skills so host/plugin skills (`ui-ux-pro-max`, `graphify-usage`, ponytail) stay usable; docs teach the mechanisms that actually bind (agent-file edits, v2 `integration.use` policies) because global permission rules lose to agent rules (appended last).
- Shell: content-free diagnostics + test runners auto-approve; content readers (`git diff/log/show`, `docker logs`, `kimaki session read`), redirection, and `git --output` ask; `rm -rf`/force-push denies moved LAST so last-match-wins keeps them (the security delta caught the first guard placement demoting denies to ask).
- Config/validators: `external_directory` ask, `experimental.subagent_depth`, `compaction.keep.tokens`; v1-only actions rejected, plugin/tolerated actions accepted, nested `agents.<id>.permissions` checked, adapter-order + agent-allowlist-order tests added.
- Evidence: doctor 24/24; clean OpenCode 2.0.32 resolved-rule checks (isolated service); container e2e v2.0.32 43/43 and v1.19.2 regression; found the 2-3-call `debug agents` warm-up quirk.
- Lesson: v1→v2 permission-map order is load-bearing - wildcard first, allows, guards, denies last. Never append ask guards after denies (last match wins).

### 2026-10-16 05:30 - v2 hardening: plugin aligned to the published v2.0.30 API, verified on real v1 + v2 sandboxes

**Agent:** orchestrator
**Summary:** Hardened the OpenCode v2 path on `feat/skills-and-v2-hardening` (which also carries the Superpowers skills port) and verified it against real hosts.
- Live-docs + shipped-type verification found the v2 plugin registered the right hooks but wired the wrong event shapes: context injection read a non-existent `event.context` (now `event.system` text parts), logging used a non-existent `ctx.client` (now a console fallback), and `ctx.event` was used as a callback (now `subscribe({signal})` + AbortController); hook registrations are awaited/contained (`Promise<Registration>`).
- A disposable Docker sandbox against **opencode 2.0.30** found two more: the v2 skill descriptor omitted the required `name` (plugin-spec skill delivery threw `SchemaError`), and v2-emitted config carried keys v2 marks unsupported.
- The review cycle then caught a data-loss bug — the new config strip deleted *user* values for keys the installer never manages — removed; the v2 guard now emits rate-limited telemetry when a read event has no resolvable path (fail-open made visible).
- Final verification: disposable Docker sandboxes on **opencode 1.19.2 (regression PASS)** and **2.0.30 (fixes PASS)** — plugin loads, all 10 agents and 27 skills discovered on both, zero plugin errors; docs overclaims corrected and a README roadmap note added.
- Caveat: the sandbox has no model/API key, so live guard-block, context injection, and `--target auto` detection remain unexercised — the tracked exit gate before declaring v2 fully supported.

### 2026-10-15 01:00 - `--target auto` host detection + UI/UX backlog entry

**Agent:** orchestrator
**Summary:** Landed OpenCode host-version detection for `--target auto` on `feat/auto-target-detection`, plus the deferred UI/UX (ui-ux-pro-max) backlog entry.
- `auto` runs `opencode --version` (spawnSync, pinned `cwd` to avoid repo-local shim resolution, 4s timeout, stderr fallback) and selects v2 when the major is >= 2, else v1; explicit `--target` and a manifest-recorded target still win; detection runs once per process, after structural guards, and fails open to v1. `AGENTS_OPENCODE_HOST_VERSION` overrides detection (tests/CI).
- Gated PASS-WITH-CAVEATS (Tier 1 + Tier 2 requirements/code/security over 2 cycles). The security lens flagged the Windows CWD-before-PATH shim risk — the sole blocking item — fixed by pinning the spawn `cwd`.
- Also fixed the CI-only installer failure that turned main red: `testGlobalAndProjectLifecycle` wasn't hermetic under an ambient `XDG_CONFIG_HOME` (GitHub runners set it); landed on `fix/installer-test-xdg-hermetic` (merged).
- Lesson (recurring): `git checkout -b <branch> origin/main` sets the branch upstream to `origin/main`, so a bare `git push` pushes straight to main. Use `git switch -c` / `--no-track` and protect `main`.
- BACKLOG: Phase 1 marked partly shipped; new "UI/UX skill integration (deferred)" section (UIUX-1).

### 2026-10-15 00:30 - OpenCode v1/v2 dual support (target adapter, dual plugin, plugin-spec install, XDG fix)

**Agent:** orchestrator
**Summary:** Shipped OpenCode v1/v2 dual support on `feat/opencode-v2-dual-support`; gated PASS-WITH-CAVEATS after a full multi-lens review (2 cycles) plus an independent adversarial pass.
- Installer target adapter (`scripts/lib/opencode-target.js`, `--target v1|v2|auto`): v1 `plugin`/`permission` vs v2 `plugins`/`permissions`, never co-written; manifest records the target; uninstall reverts per-target keys.
- One dual-entrypoint plugin (v1 named export + v2 default `{ id, server, setup }`); v2 hook mapping with feature-detect + per-registration containment; secret-read guard parity (throws on both hosts). Verified `opencode 1.19.0` loads the plugin (`opencode debug info`).
- Hybrid install model: file installer delivers agents/commands/skills/config; a plugin-spec install (`plugins: ["agents-opencode"]`, via new package `exports`) delivers skills + hooks/guards only; coexistence guard prevents double registration.
- Fix: installer now honors `XDG_CONFIG_HOME` (verified via `opencode debug paths`) with a legacy-path split-brain warning; new real `--v2-strict` validator + CI job.
- Caveats: v2 runtime unverified (no live v2/Bun); v2 agent/command compat relies on v2 auto-translation (documented as the load-bearing assumption); `--target auto` still resolves v1 (detection not wired).

### Earlier milestones (2025-12 to 2026-09-30)

- **2026-09-30**: docs site moved to Astro Starlight on Cloudflare Workers; GitHub Pages artifacts removed, `site/` kept out of the npm tarball. **2026-09-28/29**: multi-lens pre-commit gate (doctor + requirements/code/security/ux), fail-closed validators, `@researcher` decision grounding, README/instruction pruning.
- **2026-09-18**: permission fixes (bash denies, question tool), plugin runtime inventory + secret guards, config uplift (`subagent_depth`, compaction, watcher), installer writes only managed config keys. **2026-08-22**: two-tier review gate, Socket.dev license fix, dev-dep bumps.
- **2026-07-02**: v2.2.0 uplift (usage showcase, docs pruning, 7 coordination patterns, legal-advisor generalization, code-change-impact, human-in-loop). **2026-05-05**: v2.0.0 uplift (runtime plugin, legal-advisor, progressive disclosure, state-contract memory).
- **2026-04-25**: state contract + handoff packets, eval trend artifacts, deprecation policy, risk/changelog CI gates, canonical `.opencode/agents/`, bounded loops, `doctor` entrypoint.
- **2025-12 to 2026-03**: foundation (8 agents, 14 instruction files, lazy AGENTS.md), context optimization (~70% smaller sessions), commands migration, package-based installer, core-only skill policy, docs clarity.

### Deferred — pattern references (evaluated, not implemented)

**Agent:** orchestrator
**Summary:** Researched Anthropic agent patterns; three genuine gaps worth a follow-up. References retained for reuse.
- Voting/redundancy to harden Tier 2: https://www.anthropic.com/engineering/building-effective-agents ("Parallelization → Voting")
- Effort-scaling rules for delegation: https://www.anthropic.com/engineering/multi-agent-research-system (principle #3)
- Filesystem artifact handoff (bypass coordinator "game of telephone"): https://www.anthropic.com/engineering/multi-agent-research-system (Appendix)
