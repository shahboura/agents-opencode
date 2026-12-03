# Deprecations

## 5.0.0 — scope narrowed to a review and gate kit

The pack stopped being an agent framework (Level C, breaking). A benchmark showed no gain
from the orchestration layer over the host's own agents, so 5.0 keeps only what specifies,
enforces, and reviews a change.

- **Agents removed:** `orchestrator`, `codebase`, `planner`, `docs`, `em-advisor`,
  `legal-advisor`, `blogger`. Use OpenCode's built-in `build` and `plan` agents; content
  drafting runs on `build` with the `blogger` skill.
- **Agent added:** `gatekeeper`, the CI runner for `templates/ci/review-gate.yml` (no
  shell, no web, writes only `.gate/outcome.txt`).
- **Commands removed:** `/plan-project`, `/execution-loop`, `/stop-loop`, `/checkpoint`,
  `/retro`, `/generate-tests`, `/refactor-plan`, `/api-docs`, `/architecture-decision`,
  `/create-readme`, `/1-on-1-prep`, `/legal-review`. `/review-gate` is new.
- **Skills removed:** the language skills (`dotnet`, `python`, `typescript`, `flutter`,
  `go`, `java-spring`, `node-express`, `react-next`, `ruby-rails`, `rust`,
  `sql-migrations`), plus `security-audit`, `ux-responsive`, `refactoring`, `adr`,
  `api-documentation`, `project-bootstrap`, `codebase-discovery`, `legal-advisor`. Put
  language rules in linters, type-checker settings, and CI. The UX and code-smell
  references moved to `.opencode/instructions/review/` for the review lenses.
- **Installer:** `--languages` is accepted and ignored with a warning.
- **Existing installs:** the installer removes manifest-recorded skill directories and
  agent and command files that no longer ship, after a complete backup. A failed backup
  keeps the file and keeps managing it, so `--uninstall` still removes it.
- **Rollback:** reinstall 4.x.

## 4.x — retired plugin-spec installs

Adding the package as an OpenCode plugin entry (`"plugin": ["agents-opencode"]` on v1,
`"plugins": ["agents-opencode"]` on v2) is retired (Level B). An existing entry still
resolves in 4.x: it loads the secret-read guard and the context block (untrusted-memory
rule, plus a state pointer when the project has `state/session-state.json`) and logs a
warning, but delivers no agents, commands, or skills.

- **Migrate:** run `npx agents-opencode --global` or `npx agents-opencode --project .`.
  The installer strips the plugin entry and copies the bundled plugin, so the guard remains.
- **Removal:** 5.0 removes the package entrypoint; the plugin entry stops resolving.

## 4.0.0 — removed `docs-validation` and `agent-diagnostics`

Both skills were removed in **4.0.0** (Level C, breaking). Each restated commands the
pack already ships, and both were maintainer-only.

- **Migrate:** `npm run validate:docs` for link/docs checks, `npm run doctor` for
  agent/config validation, or `node scripts/validate-agents.js` for the narrow case.
- **Existing installs:** the installer prunes manifest-recorded skill directories that no
  longer ship, after a complete backup. A failed backup keeps the directory, warns, and
  leaves it unmanaged.
- **Rollback:** reinstall 3.1.x, or restore the two directories from its package into
  `.opencode/skills/` (or the global config skills dir).
- **Why a major:** removing installed skills is a breaking change; 4.0.0 is the version
  that carries it.
