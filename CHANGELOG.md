# Changelog

## [5.0.0](https://github.com/shahboura/agents-opencode/compare/v4.3.5...v5.0.0) (2026-12-04)


### ⚠ BREAKING CHANGES

* **gate:** gate:pass and the pre-commit hook now require the security and code lenses for every non-trivial diff.
* the em-advisor, legal-advisor, and blogger agents and the /1-on-1-prep and /legal-review commands are removed.

### Features

* **ci:** lint the CI templates with actionlint and shellcheck ([#194](https://github.com/shahboura/agents-opencode/issues/194)) ([02e1e78](https://github.com/shahboura/agents-opencode/commit/02e1e7872514d72d557476ee0e20fea70619e17f)), closes [#191](https://github.com/shahboura/agents-opencode/issues/191)
* **ci:** reusable review-gate workflow and installer --ci ([#195](https://github.com/shahboura/agents-opencode/issues/195)) ([5176098](https://github.com/shahboura/agents-opencode/commit/51760985d4d1dee2a9588a2a56a5d77a1b2edb0a))
* **gate:** add gate:summary, agent-recorded evidence and an opt-in local hook ([#201](https://github.com/shahboura/agents-opencode/issues/201)) ([3053a13](https://github.com/shahboura/agents-opencode/commit/3053a132d02b7c26345865a55cc705508a1645de)), closes [#155](https://github.com/shahboura/agents-opencode/issues/155)
* **gate:** tier review lenses by risk and cap delta reviews ([#196](https://github.com/shahboura/agents-opencode/issues/196)) ([862b95a](https://github.com/shahboura/agents-opencode/commit/862b95a24861fea7d731a68c40ccca23892b2c46)), closes [#191](https://github.com/shahboura/agents-opencode/issues/191)
* **site:** keep header controls visible below 50rem ([#185](https://github.com/shahboura/agents-opencode/issues/185)) ([3064372](https://github.com/shahboura/agents-opencode/commit/306437201078982b7c2d28c954f1631795df9be1))
* trim the pack to a review and gate kit ([#190](https://github.com/shahboura/agents-opencode/issues/190)) ([bfac783](https://github.com/shahboura/agents-opencode/commit/bfac78395d08ecbda220425c66541587eec47f12))


### Bug Fixes

* **deps:** update npm packages and close Dependabot alerts ([#192](https://github.com/shahboura/agents-opencode/issues/192)) ([58711b8](https://github.com/shahboura/agents-opencode/commit/58711b84b0c27eace867b19b2a68727763922b63))
* **guards:** document and test shell secret-read guard residuals ([#141](https://github.com/shahboura/agents-opencode/issues/141)) ([#198](https://github.com/shahboura/agents-opencode/issues/198)) ([ec051ca](https://github.com/shahboura/agents-opencode/commit/ec051ca169d09c241b370e5c5f89f273ce504c3a))
* **installer:** cover retired agent/command pruning on upgrade with tests ([#202](https://github.com/shahboura/agents-opencode/issues/202)) ([83d88ce](https://github.com/shahboura/agents-opencode/commit/83d88ce5fcddce7720ba71b4ae613abc586f175f))
* **installer:** tidy install.js output and skip symlink gate test without symlinks ([#199](https://github.com/shahboura/agents-opencode/issues/199)) ([7172497](https://github.com/shahboura/agents-opencode/commit/7172497bc3d0bf9c83a7321928f10ed8df6c86da))
* **review-gate:** record the pass only where the gate scripts exist ([#204](https://github.com/shahboura/agents-opencode/issues/204)) ([8b55875](https://github.com/shahboura/agents-opencode/commit/8b558752e599a82f3d7f00b7977ff7678fb2f85b))

## [4.3.5](https://github.com/shahboura/agents-opencode/compare/v4.3.4...v4.3.5) (2026-11-03)


### Bug Fixes

* **package:** stop shipping dev-only files and scaffold project templates ([#182](https://github.com/shahboura/agents-opencode/issues/182)) ([61cca94](https://github.com/shahboura/agents-opencode/commit/61cca94a6661d22a01f3ae54f0c93db467b3dc08))
* **site:** add npm link and clarify the v2 tooltip ([#183](https://github.com/shahboura/agents-opencode/issues/183)) ([45cb097](https://github.com/shahboura/agents-opencode/commit/45cb0974c9e00f6d9b709cecefc0d64be6c359b3))

## [4.3.4](https://github.com/shahboura/agents-opencode/compare/v4.3.3...v4.3.4) (2026-11-03)


### Bug Fixes

* **site:** correct the v2 compatibility status ([#180](https://github.com/shahboura/agents-opencode/issues/180)) ([0e28045](https://github.com/shahboura/agents-opencode/commit/0e2804591de4c8827a91cc2028bcaa2996f405bc))

## [4.3.3](https://github.com/shahboura/agents-opencode/compare/v4.3.2...v4.3.3) (2026-11-02)


### Bug Fixes

* **site:** quote the landing description so frontmatter parses ([#174](https://github.com/shahboura/agents-opencode/issues/174)) ([f12982b](https://github.com/shahboura/agents-opencode/commit/f12982be45ca8700d59d2dee4da79cbd67a06cf3))

## [4.3.2](https://github.com/shahboura/agents-opencode/compare/v4.3.1...v4.3.2) (2026-11-02)


### Bug Fixes

* **guards:** cover common readers and narrow the key exemption ([#170](https://github.com/shahboura/agents-opencode/issues/170)) ([849c11f](https://github.com/shahboura/agents-opencode/commit/849c11f7ab3236c4c122158cb7e5990460780752))

## [4.3.1](https://github.com/shahboura/agents-opencode/compare/v4.3.0...v4.3.1) (2026-11-01)


### Bug Fixes

* **guards:** stop treating grep/sed/awk patterns as secret paths ([#167](https://github.com/shahboura/agents-opencode/issues/167)) ([6b64297](https://github.com/shahboura/agents-opencode/commit/6b64297182494883d5b02122c2694ab48e418245))

## [4.3.0](https://github.com/shahboura/agents-opencode/compare/v4.2.1...v4.3.0) (2026-10-31)


### Features

* **agents:** allow Playwright test runs in the pack ([85030f7](https://github.com/shahboura/agents-opencode/commit/85030f75ccdbdc0526ed4cce6e11e324e764e453))


### Bug Fixes

* **site:** stop tracking the shared node_modules symlink ([6ce9d97](https://github.com/shahboura/agents-opencode/commit/6ce9d977509d7eb980425c57de6960c78f73bc9c))


### Documentation

* **site:** brand revamp — landing, tokens, theme control, IA, agentic install ([82b3acd](https://github.com/shahboura/agents-opencode/commit/82b3acdac261bec9544366248f6f0e576a6c8172))

## [4.2.1](https://github.com/shahboura/agents-opencode/compare/v4.2.0...v4.2.1) (2026-10-31)


### Bug Fixes

* **deps:** override re2js to 2.8.7 ([eb261bc](https://github.com/shahboura/agents-opencode/commit/eb261bc49966f39461b41bf716ea124144b335f7))
* **skills:** clear SkillSpector findings and add scan gate ([ef0832c](https://github.com/shahboura/agents-opencode/commit/ef0832c6499a10a506950a1f3331865c1c51202b))

## [4.2.0](https://github.com/shahboura/agents-opencode/compare/v4.1.0...v4.2.0) (2026-10-30)


### Features

* **agents:** add review triggers and shared discovery skill ([f2e7fea](https://github.com/shahboura/agents-opencode/commit/f2e7fea0f38a2c1cd807798442503777710c2d3a))


### Bug Fixes

* **guards:** close shell-guard bypasses and retain drill artifacts ([163f8bd](https://github.com/shahboura/agents-opencode/commit/163f8bd7b6d780c93bbece96354ce2882ab88f06))

## [4.1.0](https://github.com/shahboura/agents-opencode/compare/v4.0.1...v4.1.0) (2026-10-24)


### Features

* add session context budget guardrail ([723063b](https://github.com/shahboura/agents-opencode/commit/723063b4be17ec6b34c87520704c4a77a1d22623))
* **gate:** require acceptance criteria and lens evidence ([b1bfab2](https://github.com/shahboura/agents-opencode/commit/b1bfab2454a5a2aa54f216dc0cc1490b9d547f56))


### Bug Fixes

* **site:** remediate zod and undici advisories ([336e6d2](https://github.com/shahboura/agents-opencode/commit/336e6d288adfe8b0c06db1d5a950d9959fbf00f8))

## [4.0.1](https://github.com/shahboura/agents-opencode/compare/v4.0.0...v4.0.1) (2026-10-24)


### Bug Fixes

* **agents:** repair permission allowlists and prune the command README ([0d7587e](https://github.com/shahboura/agents-opencode/commit/0d7587e6c44978d85c856bf02caa91cbee1fb920))

## [4.0.0](https://github.com/shahboura/agents-opencode/compare/v3.1.3...v4.0.0) (2026-10-24)


### ⚠ BREAKING CHANGES

* docs-validation and agent-diagnostics are removed in 4.0.0. Both restated commands the pack already ships and were maintainer-only. Migration: npm run doctor, npm run validate:docs, node scripts/validate-agents.js. See DEPRECATIONS.md for the rollback note.

### Features

* trim context, enforce review evidence, and retire two maintainer skills ([#125](https://github.com/shahboura/agents-opencode/issues/125)) ([c9da9b0](https://github.com/shahboura/agents-opencode/commit/c9da9b07e41721eaa0c9fe7b55a80408ecba7fc2))

## [3.1.3](https://github.com/shahboura/agents-opencode/compare/v3.1.2...v3.1.3) (2026-10-22)


### Bug Fixes

* **agents:** harden secret reads and review gate permissions ([7014e3d](https://github.com/shahboura/agents-opencode/commit/7014e3d98bd6192062e76ef4347a3a836808ad6e))

## [3.1.2](https://github.com/shahboura/agents-opencode/compare/v3.1.1...v3.1.2) (2026-10-18)


### Bug Fixes

* **installer:** harden stale-install cleanup advice ([77597fb](https://github.com/shahboura/agents-opencode/commit/77597fba4b6b84c4e76e5307765cb9928b91feb1))

## [3.1.1](https://github.com/shahboura/agents-opencode/compare/v3.1.0...v3.1.1) (2026-10-18)


### Bug Fixes

* **installer:** realpath-check global split warning ([2166283](https://github.com/shahboura/agents-opencode/commit/2166283a19e43fa7f761ce7e88beb2bb3a7ecfea))

## [3.1.0](https://github.com/shahboura/agents-opencode/compare/v3.0.0...v3.1.0) (2026-10-18)


### Features

* **agents:** host-compatible v2 permissions, skill policy, and shell allowlist ([423c27b](https://github.com/shahboura/agents-opencode/commit/423c27bb285dc3b03077f1da085ffcb61a1741b2))

## [3.0.0](https://github.com/shahboura/agents-opencode/compare/v2.6.0...v3.0.0) (2026-10-16)


### Features

* **installer:** detect OpenCode host version for --target auto ([8549f1c](https://github.com/shahboura/agents-opencode/commit/8549f1ccca6e85c52f65acc58085790c8b705c6a))
* **opencode:** add v1/v2 dual support (target adapter, dual plugin, plugin-spec install, XDG fix) ([391cf27](https://github.com/shahboura/agents-opencode/commit/391cf27f7a31da6a36d6bdf5c1838d8815fdcb73))
* **skills:** port systematic-debugging, TDD, and verification-before-completion ([c398f72](https://github.com/shahboura/agents-opencode/commit/c398f729cfc1f36796bb9fbac935bab4306c4b58))


### Bug Fixes

* **installer:** make global-path lifecycle test hermetic under XDG_CONFIG_HOME ([dd84485](https://github.com/shahboura/agents-opencode/commit/dd8448509024e6e4747937aa138d546876a9391a))
* **opencode:** align v2 plugin with the published v2.0.30 API ([1d6a372](https://github.com/shahboura/agents-opencode/commit/1d6a37271d3893d1ad0fc6ef6169811879dbf43c))


### Miscellaneous Chores

* release 3.0.0 ([377e9f6](https://github.com/shahboura/agents-opencode/commit/377e9f6616b3fc56cff6b5729638cf3c1bd193c4))

## [2.6.0](https://github.com/shahboura/agents-opencode/compare/v2.5.1...v2.6.0) (2026-09-30)


### Features

* **agents:** review gate, decision grounding, instruction cleanup ([#101](https://github.com/shahboura/agents-opencode/issues/101)) ([530dfbb](https://github.com/shahboura/agents-opencode/commit/530dfbbbea2447e8e0672e56061d865b3cb0c678))
* **docs:** migrate docs site to Astro Starlight on Cloudflare Workers ([546fa84](https://github.com/shahboura/agents-opencode/commit/546fa84d4cc5aed2b415d0538d4ad88152512e2b))


### Bug Fixes

* **validation:** fail closed on malformed permission structures + review-gate docs ([#96](https://github.com/shahboura/agents-opencode/issues/96)) ([5e50446](https://github.com/shahboura/agents-opencode/commit/5e5044630917a93a288fd1753458206286394cbc))

## [2.5.1](https://github.com/shahboura/agents-opencode/compare/v2.5.0...v2.5.1) (2026-09-28)


### Bug Fixes

* **validation:** close strict/parser gaps found in review ([abbb081](https://github.com/shahboura/agents-opencode/commit/abbb0813f245e9a845228bbf58e19105d57f1ece))

## [2.5.0](https://github.com/shahboura/agents-opencode/compare/v2.4.2...v2.5.0) (2026-09-28)


### Features

* **orchestrator:** multi-lens pre-commit review gate ([#92](https://github.com/shahboura/agents-opencode/issues/92)) ([67bfc7f](https://github.com/shahboura/agents-opencode/commit/67bfc7f14c70e31f3e3811edd86ef2a205c19a3e))

## [2.4.2](https://github.com/shahboura/agents-opencode/compare/v2.4.1...v2.4.2) (2026-09-20)


### Bug Fixes

* **package:** add bugs/test metadata and document Socket license false positive ([#89](https://github.com/shahboura/agents-opencode/issues/89)) ([f9afabb](https://github.com/shahboura/agents-opencode/commit/f9afabb258155fd15fbacaf8fc64d66c2f114d82))

## [2.4.1](https://github.com/shahboura/agents-opencode/compare/v2.4.0...v2.4.1) (2026-09-19)


### Bug Fixes

* **permissions:** enforce nested bash denies and stop installer config leakage ([#86](https://github.com/shahboura/agents-opencode/issues/86)) ([a88a8c4](https://github.com/shahboura/agents-opencode/commit/a88a8c4f1b18a4630f5d7e972e0c84513d61ab0a))

## [2.4.0](https://github.com/shahboura/agents-opencode/compare/v2.3.2...v2.4.0) (2026-08-22)


### Features

* **orchestrator:** pre commit review gate ([#83](https://github.com/shahboura/agents-opencode/issues/83)) ([cb413b6](https://github.com/shahboura/agents-opencode/commit/cb413b6573fe6d3735c3c33f1fc553f90906391f))

## [Unreleased]

### Breaking Changes

* [capability:skills] **Retired `docs-validation` and `agent-diagnostics`** (Level C, 4.0.0) — both restated commands the pack already ships and were maintainer-only, so they leave the skill set: 29 → 27 skills, 57 → 55 catalog entries. There is no replacement skill — run `npm run validate:docs`, `npm run doctor`, or `node scripts/validate-agents.js`. Migration and rollback: `DEPRECATIONS.md`.

### Features
* [capability:agents] **Host-friendly skill policy** — pack agents now allow all skills (`skill: { "*": "allow" }`) instead of pack-only allowlists, so host and plugin skills (`ui-ux-pro-max`, `graphify-usage`, ponytail) stay usable. Added "if present" UI/UX and large-repo hooks to `codebase`/`orchestrator`, a native-tools-first note, and docs on the mechanisms that actually restrict pack agents (agent-file edits, v2 `integration.use` policies).
* [capability:agents] **Starter shell allowlist** — `codebase`, `orchestrator`, and `em-advisor` auto-approve content-free diagnostics (`git status`, `ls`, `docker ps`, `kimaki session list`), `kimaki buttons` (Discord option buttons), and common test runners; content readers (`git diff/log/show`, `docker logs`, `kimaki session read`), redirection, and `git --output` still ask; `rm -rf` and force-pushes stay denied.
* [capability:security] **v2 overlay fixes** — `external_directory` is `ask` (was `deny`, which blocked cross-directory flows), top-level `subagent_depth` replaced by `experimental.subagent_depth`, and `compaction.prune` replaced by `compaction.keep.tokens` (pack-repo defaults; the installer emits only `$schema`/plugin/permission, so these are not written into user configs).
* [capability:validation] **v2 host-compatible validators** — v2 conformance now rejects only v1-only action names (`bash`/`task`/`write`/`patch`/`doom_loop`/`lsp`) and accepts plugin-defined actions (`browser`, `execute`); skill allowlists may be allow-all, and unknown allow entries warn as host skills instead of failing.

* [capability:docs] **Docs site migration** — Moved the documentation site from Jekyll (`docs/`, GitHub Pages) to **Astro Starlight** under `site/`, deployed to **Cloudflare Workers Static Assets** via `.github/workflows/deploy-docs.yml` and `site/wrangler.jsonc` (replacing `.github/workflows/pages.yml`). Repointed the README badge/docs links and internal references to the new content paths/site URLs, excluded the site's deps/build from markdown and link validation, kept it out of the published npm package, and updated the compatibility matrix.
* [capability:workflow] **Decision Grounding Gate** — New read-only `@researcher` subagent plus a `decision-grounding` skill and orchestrator Pattern 9: ground high-stakes (T1–T4) decisions in current primary sources before implementation. Triggered by decision structure (one-way door, blast radius, workaround smell, volatility) rather than self-reported confidence; fail-closed parent acceptance; bounded budget (≤3 decisions/task, ≤6 fetches). Widens the pack to 10 agents and 24 skills.
* [capability:workflow] **Multi-Lens Pre-Commit Review Gate** — Two-tier gate in the orchestrator workflow: Tier 1 (automated `npm run doctor` harness with baseline comparison) plus Tier 2, upgraded from a single `@review` to a concurrent multi-lens panel (requirements / code / security / ux-responsive). Adds diff-freeze snapshotting, lens selection, a review triage flow, and a user decision panel for declined critical/security/data-loss/requirement findings (orchestrator has no veto). Defines the review cycle, adds a per-task global budget, and scopes re-review to the delta (2-cycle cap). `@review` gains Review Lenses: lens scope, an output contract, and the evidence rule. Gate outcomes: PASS / PASS-WITH-CAVEATS / FAIL with escalation.
* [capability:workflow] **Interview pattern** — Structured Q&A (3-5 targeted questions) added to orchestrator Planning Phase before plan creation.
* [capability:workflow] **Goal condition in checkpoints** — `**Goal:**` field added to Checkpoint Format for self-validating loops.
* [capability:memory] **Progressive disclosure in AGENTS.md** — Trimmed from 231 to 202 lines. Replaced verbose skill/agent lists with on-demand reference pointers. Added `validate-agents.js` governance pointer.
* [capability:workflow] add bounded loop execution workflow (`/execution-loop`, `/stop-loop`) with loop protocol guidance across orchestrator/codebase/review agents
* [capability:validation] add `doctor` validation entrypoint and route `validate:all` through it

### Changed

* [capability:validation] **Instruction file budget** — Bumped from 200 to 250 lines. Instruction files are loaded on-demand (progressive disclosure), not at session start, so the tighter agent-file budget (200) is the right context constraint.

### Bug Fixes

* [capability:installer] **Global split-warning accuracy** — the installer no longer reports "installs at BOTH paths" when the legacy `~/.config/opencode` is a symlink to the active `$XDG_CONFIG_HOME/opencode` directory (same real path; following the old advice would delete the active install). The expected XDG-only layout (active install, empty legacy path) is now silent instead of warning on every run. Genuine splits still warn, and a legacy path that is a symlink now gets "remove the link, not its target" advice so cleanup cannot follow it.
* [capability:docs] Corrected v1/v2 docs to state that v1-shaped agent frontmatter is supported on v2 (auto-translated and verified on OpenCode 2.0.32), not "prepared".
* [capability:validation] improve validation reliability by excluding `example/**` from markdown/docs checks and fixing Windows npm spawn behavior in doctor
* [capability:agents] migrate agent layout to canonical `.opencode/agents/` and align installer/validation/docs to the plural standard
* [capability:security] add CI secret scanning to validation summary gating

## [2.3.2](https://github.com/shahboura/agents-opencode/compare/v2.3.1...v2.3.2) (2026-07-08)


### Bug Fixes

* tarball cleanup and README restructure ([cfa6f28](https://github.com/shahboura/agents-opencode/commit/cfa6f2815abfd2f253b73561a826de1d8da2abe3))
* **Tarball cleanup** — `.opencode/package-lock.json` and `.opencode/package.json` no longer ship in the npm tarball. These dev-only plugin dependency files were scanned by Socket.dev, which flagged Apache-2.0 transitive deps and docked the license score to 70 despite MIT licensing. Fixed by replacing the wildcard `"files": [".opencode"]` with explicit subdirectories.
* **README restructure** — moved cache efficiency stats to 2nd section (was near bottom), added a 30-second demo, collapsed the 10-command install block into 1 command + `<details>`, trimmed verbose behavior notes, moved permission YAML into `<details>`, and rewrote the agent "Best For" column from role labels to action+outcome.
* **July metrics** — added July column to the efficiency table (145M cache hits, 98.2% hit rate, 1,016 requests). Combined 3-month hit rate now 97.3% across 2,803 requests.

## [2.3.1](https://github.com/shahboura/agents-opencode/compare/v2.3.0...v2.3.1) (2026-07-03)


### Bug Fixes

* bump package version for v2.3.1 release ([5be7011](https://github.com/shahboura/agents-opencode/commit/5be701104325a63817bd94a0fca25c72778e01a9))
* Claude Code adapter with marketplace manifest and generator script
* 23 skills ported, OpenCode content stripped at build time
* Version auto-detected from package.json
* Docs: README, getting-started, index updated for both platforms
* Obsolete opencode.json plugin docs removed
* dist/ excluded from lint
* Install: /plugin marketplace add shahboura/agents-opencode-claude
          /plugin install agents-opencode@shahboura

## [2.3.0](https://github.com/shahboura/agents-opencode/compare/v2.2.0...v2.3.0) (2026-07-02)


### Features

* **orchestrator:** direct implementation routing, agent/skill size gate ([#68](https://github.com/shahboura/agents-opencode/issues/68)) ([3ef882d](https://github.com/shahboura/agents-opencode/commit/3ef882d889f5d82071d4adbcb227785384035626))

## [2.2.0](https://github.com/shahboura/agents-opencode/compare/v2.1.1...v2.2.0) (2026-07-02)


### Features

* v2.2.0 — cache metrics, docs pruning, agent modernization, human-in-loop, code-change-impact skill ([#65](https://github.com/shahboura/agents-opencode/issues/65)) ([24cd6d4](https://github.com/shahboura/agents-opencode/commit/24cd6d4a065e8aabbd28b0b0e06d8b71debe1edb))

## [2.1.1](https://github.com/shahboura/agents-opencode/compare/v2.1.0...v2.1.1) (2026-05-07)


### Bug Fixes

* exclude dev files from GitHub release archives via export-ignore ([#47](https://github.com/shahboura/agents-opencode/issues/47)) ([855507b](https://github.com/shahboura/agents-opencode/commit/855507bd48837cfe28c64afb8cf784c27231fabf))
* exclude dev files from GitHub release archives via export-ignore ([#49](https://github.com/shahboura/agents-opencode/issues/49)) ([2296fbc](https://github.com/shahboura/agents-opencode/commit/2296fbcebb8bbcf7d987f40b64c653300a666fb9))

## [2.1.0](https://github.com/shahboura/agents-opencode/compare/v2.0.1...v2.1.0) (2026-05-07)


### Features

* add career-content skill with cross-review fixes and Skill-First refactor ([#45](https://github.com/shahboura/agents-opencode/issues/45)) ([6519d87](https://github.com/shahboura/agents-opencode/commit/6519d87dd9595436df07780ade90ee68be815d5e))

## [2.0.1](https://github.com/shahboura/agents-opencode/compare/v2.0.0...v2.0.1) (2026-05-07)


### Bug Fixes

* add scripts/lib to npm package files and npx integrity test ([#43](https://github.com/shahboura/agents-opencode/issues/43)) ([dddad7f](https://github.com/shahboura/agents-opencode/commit/dddad7f6688d56a3f6099a5a155ee1407366059c))

## [2.0.0](https://github.com/shahboura/agents-opencode/compare/v1.5.0...v2.0.0) (2026-05-07)


### ⚠ BREAKING CHANGES

* removed legacy .opencode/agent/ directory support. Only .opencode/agents/ (plural) is supported. Users must run 'mv .opencode/agent .opencode/agents' before upgrading.
* removed legacy .opencode/agent/ directory support. Only .opencode/agents/ (plural) is supported. Users must run 'mv .opencode/agent .opencode/agents' before upgrading.

### Features

* add legal-advisor standalone mode and code quality fixes ([#41](https://github.com/shahboura/agents-opencode/issues/41)) ([4c4c259](https://github.com/shahboura/agents-opencode/commit/4c4c259896ba624a70d7f03412d984ca4f435078))
* add OpenCode /plugin install support and legal-advisor standalone mode ([#39](https://github.com/shahboura/agents-opencode/issues/39)) ([b16848b](https://github.com/shahboura/agents-opencode/commit/b16848bc43f329919bf019c65810122e1f7f3fcd))
* **agents:** add plugin compatibility, legal-advisor, and memory optimization ([#37](https://github.com/shahboura/agents-opencode/issues/37)) ([aec36b7](https://github.com/shahboura/agents-opencode/commit/aec36b712332db42292f3a06f2d0df263c0e5c2d))

## [2.0.0] - 2026-05-05

### Breaking Changes [capability:breaking]
- Removed legacy `.opencode/agent/` directory support. Only `.opencode/agents/` (plural) is supported.
  Migrate by running: `mv .opencode/agent .opencode/agents`

### Added [capability:agents]
- `legal-advisor` agent: license auditing, IP review, data privacy assessment, and regulatory guidance
- `/legal-review` command: review licenses, compliance, and data privacy
- `legal-advisor` skill with progressive disclosure (core + license-matrix + privacy-checklists references)

### Added [capability:plugins]
- OpenCode runtime plugin with compaction hooks, safety checks, and environment injection
- Plugin registration via `opencode.json` — compatible with OpenCode `Install plugin` command
- Config merger handles plugin array merging to prevent duplicate entries

### Changed [capability:memory]
- Instruction files refactored for progressive disclosure (core + reference split for 4 files)
- Session state contract expanded with plugin_version, legal_reviews, compaction_count
- Handoff packets now include Plugin Context section
- Context size checker adds per-file instruction budget warnings (200-line threshold)

### Changed [capability:validation]
- Skills standardized against agentskills.io specification (license, compatibility, metadata)
- Removed legacy `$ARGUMENTS` token check from eval harness
- Removed legacy agent directory fallback from validator

### Changed [capability:refactor]
- install.js modularized into scripts/lib/ (paths, file-ops, config-mutator)
- 5 existing agents refreshed with legal-aware and best-practice updates

## [1.5.0](https://github.com/shahboura/agents-opencode/compare/v1.4.2...v1.5.0) (2026-04-25)


### Features

* **governance:** add risk-aware validation, eval artifacts, and project state/handoff workflows ([#31](https://github.com/shahboura/agents-opencode/issues/31)) ([8155365](https://github.com/shahboura/agents-opencode/commit/8155365abe47ff1d3886366810ac32c3d46d476c))

## [1.4.2](https://github.com/shahboura/agents-opencode/compare/v1.4.1...v1.4.2) (2026-04-24)


### Bug Fixes

* **ci:** ensure gitleaks PR scan works in validation workflow ([21f65b1](https://github.com/shahboura/agents-opencode/commit/21f65b10e2dd624b8642c7f1b372c74f30350010))

## [1.4.1](https://github.com/shahboura/agents-opencode/compare/v1.4.0...v1.4.1) (2026-03-15)


### Bug Fixes

* **release:** trigger patch release ([af5ecf3](https://github.com/shahboura/agents-opencode/commit/af5ecf3bac0d3ed70cc4bc0999e259ce527ae1cd))
* installer backup redesign with readable sessions and restore hints ([#13](https://github.com/shahboura/agents-opencode/pull/13))

## [1.4.0](https://github.com/shahboura/agents-opencode/compare/v1.3.1...v1.4.0) (2026-03-15)


### Features

* harden installer lifecycle and adopt skill-first instruction model ([#11](https://github.com/shahboura/agents-opencode/issues/11)) ([dddcf8c](https://github.com/shahboura/agents-opencode/commit/dddcf8c338d1bfa38cac62f100886d57b1d9a5d5))

## [1.3.1](https://github.com/shahboura/agents-opencode/compare/v1.3.0...v1.3.1) (2026-03-13)


### Bug Fixes

* remove redundant package entrypoint files ([7438b49](https://github.com/shahboura/agents-opencode/commit/7438b4932022ff4266ce714a0024a8ff62dfeb69))

## [1.3.0](https://github.com/shahboura/agents-opencode/compare/agents-opencode-v1.2.2...v1.3.0) (2026-03-12)


### Features

* add back markdown linting with stable version ([0fae9c2](https://github.com/shahboura/agents-opencode/commit/0fae9c2625eea44b1fedb62c6ae0b0d2f42d1fac))
* Add Ctrl+K search shortcut and search hint ([a710e4b](https://github.com/shahboura/agents-opencode/commit/a710e4bdc818fa59bf5595c60a2c9c5b8ea203b9))
* Add custom dark mode toggle with JavaScript fallback ([5e4f6ad](https://github.com/shahboura/agents-opencode/commit/5e4f6adb3fcf263bce6367fe40f3e3f6845db887))
* Add dark/light mode support with system preference and toggle ([5e79a36](https://github.com/shahboura/agents-opencode/commit/5e79a36dfecbbb73a1feb6dc904a313528b5f9f1))
* add reusable skills ([af814bf](https://github.com/shahboura/agents-opencode/commit/af814bfb97fe8d690697c9d041b64c51bb27c7a4))
* Completely redesign README for better UX ([80eb130](https://github.com/shahboura/agents-opencode/commit/80eb13034baa0dadcb57efdce192701bd0bb0a12))
* enhance brutal-critic with research capabilities and sync docs ([66a29fe](https://github.com/shahboura/agents-opencode/commit/66a29fe7d49976c6dabb7bd3ca420f82a2386dda))
* Enhanced uninstall with global/local modes and complete self-cleanup ([a956fe7](https://github.com/shahboura/agents-opencode/commit/a956fe7ad0de438e1534891cd47728fac93f6770))
* improve command routing metadata and package-based install flow ([a97fbbd](https://github.com/shahboura/agents-opencode/commit/a97fbbd45d4c85184909854b9356b5770a7b6da6))
* Improve installation script performance and features ([254654b](https://github.com/shahboura/agents-opencode/commit/254654bd664c108e3e919677106dbf0e0fcf531c))
* Migrate to Beautiful Jekyll theme ([2861c98](https://github.com/shahboura/agents-opencode/commit/2861c98922115bb629fdd37d8ffca3b71c6bcd54))
* simplify installation for Windows/Linux only ([efc70b6](https://github.com/shahboura/agents-opencode/commit/efc70b6e48dfcb7de09056c99bacd707ff15b5ae))
* Uninstall removes .opencode entirely without backup ([2ab9687](https://github.com/shahboura/agents-opencode/commit/2ab9687dba11d5fc2d89cdebe6d87960b99c9070))
* update installation scripts to download from git ([4a4e932](https://github.com/shahboura/agents-opencode/commit/4a4e9327a438c7ebe44b9b03bc6b6bc08650a8c7))
* Update uninstall to work on current directory with self-cleanup ([909e5b4](https://github.com/shahboura/agents-opencode/commit/909e5b48ed8f25e164b2909d4057fb0493640e09))
* upgrade markdownlint-cli to latest version (0.47.0) ([de19bb8](https://github.com/shahboura/agents-opencode/commit/de19bb8236b519ed69f230fff60ae3e97e5391d3))


### Bug Fixes

* Change em-advisor mode from subagent to primary ([ada298c](https://github.com/shahboura/agents-opencode/commit/ada298c0fe9a34b5557a06d5ec7c0c428fa0c878))
* Comment out avatar field for Beautiful Jekyll compatibility ([6b13aa1](https://github.com/shahboura/agents-opencode/commit/6b13aa1652b63f21e0aad590de237ca016712e85))
* Comment out collections for Beautiful Jekyll compatibility ([25fdcff](https://github.com/shahboura/agents-opencode/commit/25fdcff40b038c5f124dccb0c40d5b9cdfaa46ff))
* configure markdownlint to ignore AGENTS.md and fix line length issues ([4005775](https://github.com/shahboura/agents-opencode/commit/40057758aac87a0ac5217f4258a727ca56e43549))
* correct task permissions, compact em-advisor, add skills and commands ([e4303f7](https://github.com/shahboura/agents-opencode/commit/e4303f77962c81797084045e4a08d991ecac92dc))
* Enhanced repository self-cleanup with AGENTS.md backup and thorough cleanup ([551d176](https://github.com/shahboura/agents-opencode/commit/551d1768c8daba36f0c655d4bc7edc71fc972722))
* harden publish CI, fix agent permissions and consistency ([df926df](https://github.com/shahboura/agents-opencode/commit/df926df6c878db7507272d44805079fa7f692e55))
* harden skill activation policy and permission guardrails across agents ([24c89ae](https://github.com/shahboura/agents-opencode/commit/24c89ae0a7993f4a9044acbad88b120e4ebaaa20))
* Improve search placeholder and dark mode toggle visibility ([f3d6354](https://github.com/shahboura/agents-opencode/commit/f3d63541de71e4a880dd037e4e3c66873ae6cb5a))
* Move uninstall handling before repository cloning ([c5efbb6](https://github.com/shahboura/agents-opencode/commit/c5efbb66b48421503bb20b45ebde641794cd1e64))
* Remove jekyll-sitemap plugin for GitHub Pages compatibility ([34b0184](https://github.com/shahboura/agents-opencode/commit/34b0184f76dc82daa97903f5c523f90cd9013640))
* remove lint-markdown job from GitHub Actions workflow ([bbcede6](https://github.com/shahboura/agents-opencode/commit/bbcede697298435593503538de8dfcb4ac77b141))
* remove references to lint:md script from documentation ([50910c6](https://github.com/shahboura/agents-opencode/commit/50910c675c9fb3f529bd6ece4325a1448ca0a2f7))
* remove remaining linting dependencies and fix README formatting ([f3b31d1](https://github.com/shahboura/agents-opencode/commit/f3b31d1b628e7ba7bfa8c9814abedf4175435417))
* remove remaining linting scripts from package.json ([7bd5759](https://github.com/shahboura/agents-opencode/commit/7bd5759b947793455de592e7152dc9874ee023bd))
* Resolve linting and validation issues ([ad822bc](https://github.com/shahboura/agents-opencode/commit/ad822bccc03309282ce4cf48dc00af6bc39c2941))
* Resolve UI issues with just-the-docs configuration ([845474d](https://github.com/shahboura/agents-opencode/commit/845474dc913b58479bb84baf389b44122a92bece))
* Switch back to just-the-docs with proper dark mode ([3387f2a](https://github.com/shahboura/agents-opencode/commit/3387f2af1781ac92a4ff3e474cecad7ffd283cb8))
* trigger post-concurrency release publish cycle ([874038e](https://github.com/shahboura/agents-opencode/commit/874038e20ad3b32b52a28d1205855635c4b0744a))
* trigger release pipeline for next patch ([40b26e2](https://github.com/shahboura/agents-opencode/commit/40b26e29789da0c8d723e33a95fc730644ec5c7f))

## [1.2.2](https://github.com/shahboura/agents-opencode/compare/agents-opencode-v1.2.1...agents-opencode-v1.2.2) (2026-03-09)


### Bug Fixes

* trigger post-concurrency release publish cycle ([874038e](https://github.com/shahboura/agents-opencode/commit/874038e20ad3b32b52a28d1205855635c4b0744a))

## [1.2.1](https://github.com/shahboura/agents-opencode/compare/agents-opencode-v1.2.0...agents-opencode-v1.2.1) (2026-03-09)


### Bug Fixes

* trigger release pipeline for next patch ([40b26e2](https://github.com/shahboura/agents-opencode/commit/40b26e29789da0c8d723e33a95fc730644ec5c7f))

## [1.2.0](https://github.com/shahboura/agents-opencode/compare/v1.1.2...agents-opencode-v1.2.0) (2026-03-09)

### Features

* add back markdown linting with stable version ([0fae9c2](https://github.com/shahboura/agents-opencode/commit/0fae9c2625eea44b1fedb62c6ae0b0d2f42d1fac))
* Add Ctrl+K search shortcut and search hint ([a710e4b](https://github.com/shahboura/agents-opencode/commit/a710e4bdc818fa59bf5595c60a2c9c5b8ea203b9))
* Add custom dark mode toggle with JavaScript fallback ([5e4f6ad](https://github.com/shahboura/agents-opencode/commit/5e4f6adb3fcf263bce6367fe40f3e3f6845db887))
* Add dark/light mode support with system preference and toggle ([5e79a36](https://github.com/shahboura/agents-opencode/commit/5e79a36dfecbbb73a1feb6dc904a313528b5f9f1))
* add reusable skills ([af814bf](https://github.com/shahboura/agents-opencode/commit/af814bfb97fe8d690697c9d041b64c51bb27c7a4))
* Completely redesign README for better UX ([80eb130](https://github.com/shahboura/agents-opencode/commit/80eb13034baa0dadcb57efdce192701bd0bb0a12))
* enhance brutal-critic with research capabilities and sync docs ([66a29fe](https://github.com/shahboura/agents-opencode/commit/66a29fe7d49976c6dabb7bd3ca420f82a2386dda))
* Enhanced uninstall with global/local modes and complete self-cleanup ([a956fe7](https://github.com/shahboura/agents-opencode/commit/a956fe7ad0de438e1534891cd47728fac93f6770))
* Improve installation script performance and features ([254654b](https://github.com/shahboura/agents-opencode/commit/254654bd664c108e3e919677106dbf0e0fcf531c))
* Migrate to Beautiful Jekyll theme ([2861c98](https://github.com/shahboura/agents-opencode/commit/2861c98922115bb629fdd37d8ffca3b71c6bcd54))
* simplify installation for Windows/Linux only ([efc70b6](https://github.com/shahboura/agents-opencode/commit/efc70b6e48dfcb7de09056c99bacd707ff15b5ae))
* Uninstall removes .opencode entirely without backup ([2ab9687](https://github.com/shahboura/agents-opencode/commit/2ab9687dba11d5fc2d89cdebe6d87960b99c9070))
* update installation scripts to download from git ([4a4e932](https://github.com/shahboura/agents-opencode/commit/4a4e9327a438c7ebe44b9b03bc6b6bc08650a8c7))
* Update uninstall to work on current directory with self-cleanup ([909e5b4](https://github.com/shahboura/agents-opencode/commit/909e5b48ed8f25e164b2909d4057fb0493640e09))
* upgrade markdownlint-cli to latest version (0.47.0) ([de19bb8](https://github.com/shahboura/agents-opencode/commit/de19bb8236b519ed69f230fff60ae3e97e5391d3))

### Bug Fixes

* Change em-advisor mode from subagent to primary ([ada298c](https://github.com/shahboura/agents-opencode/commit/ada298c0fe9a34b5557a06d5ec7c0c428fa0c878))
* Comment out avatar field for Beautiful Jekyll compatibility ([6b13aa1](https://github.com/shahboura/agents-opencode/commit/6b13aa1652b63f21e0aad590de237ca016712e85))
* Comment out collections for Beautiful Jekyll compatibility ([25fdcff](https://github.com/shahboura/agents-opencode/commit/25fdcff40b038c5f124dccb0c40d5b9cdfaa46ff))
* configure markdownlint to ignore AGENTS.md and fix line length issues ([4005775](https://github.com/shahboura/agents-opencode/commit/40057758aac87a0ac5217f4258a727ca56e43549))
* correct task permissions, compact em-advisor, add skills and commands ([e4303f7](https://github.com/shahboura/agents-opencode/commit/e4303f77962c81797084045e4a08d991ecac92dc))
* Enhanced repository self-cleanup with AGENTS.md backup and thorough cleanup ([551d176](https://github.com/shahboura/agents-opencode/commit/551d1768c8daba36f0c655d4bc7edc71fc972722))
* harden publish CI, fix agent permissions and consistency ([df926df](https://github.com/shahboura/agents-opencode/commit/df926df6c878db7507272d44805079fa7f692e55))
* harden skill activation policy and permission guardrails across agents ([24c89ae](https://github.com/shahboura/agents-opencode/commit/24c89ae0a7993f4a9044acbad88b120e4ebaaa20))
* Improve search placeholder and dark mode toggle visibility ([f3d6354](https://github.com/shahboura/agents-opencode/commit/f3d63541de71e4a880dd037e4e3c66873ae6cb5a))
* Move uninstall handling before repository cloning ([c5efbb6](https://github.com/shahboura/agents-opencode/commit/c5efbb66b48421503bb20b45ebde641794cd1e64))
* Remove jekyll-sitemap plugin for GitHub Pages compatibility ([34b0184](https://github.com/shahboura/agents-opencode/commit/34b0184f76dc82daa97903f5c523f90cd9013640))
* remove lint-markdown job from GitHub Actions workflow ([bbcede6](https://github.com/shahboura/agents-opencode/commit/bbcede697298435593503538de8dfcb4ac77b141))
* remove references to lint:md script from documentation ([50910c6](https://github.com/shahboura/agents-opencode/commit/50910c675c9fb3f529bd6ece4325a1448ca0a2f7))
* remove remaining linting dependencies and fix README formatting ([f3b31d1](https://github.com/shahboura/agents-opencode/commit/f3b31d1b628e7ba7bfa8c9814abedf4175435417))
* remove remaining linting scripts from package.json ([7bd5759](https://github.com/shahboura/agents-opencode/commit/7bd5759b947793455de592e7152dc9874ee023bd))
* Resolve linting and validation issues ([ad822bc](https://github.com/shahboura/agents-opencode/commit/ad822bccc03309282ce4cf48dc00af6bc39c2941))
* Resolve UI issues with just-the-docs configuration ([845474d](https://github.com/shahboura/agents-opencode/commit/845474dc913b58479bb84baf389b44122a92bece))
* Switch back to just-the-docs with proper dark mode ([3387f2a](https://github.com/shahboura/agents-opencode/commit/3387f2af1781ac92a4ff3e474cecad7ffd283cb8))
