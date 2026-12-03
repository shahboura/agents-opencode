---
title: OpenCode v1 and v2
description: What the kit needs to run, how the installer targets OpenCode v1 or v2, and the v2 differences that matter.
---

## Requirements

| Needs | Version |
|---|---|
| Node.js | 24 or newer |
| OpenCode | v1 or v2 |
| OS | Windows, Linux, or macOS |

v2 support was checked per surface: agent discovery on 2.0.30, permission rules on
2.0.32 (with `opencode debug agents`), and the plugin's secret-read guard and
compaction hook on 2.2.5. The v1 key names were checked against 1.19.2.

## Picking a target

The agent files are written in v1 form, and v2 translates them in memory. Only
`opencode.json` differs, so the installer writes one target's keys and never both:

| `--target` | Writes |
|---|---|
| `v1` | `plugin`, `permission` |
| `v2` | `permissions`, and `plugins` only if the source config lists a plugin |
| `auto` (default) | v2 when `opencode --version` reports major 2 or later, otherwise v1. An existing install keeps its recorded target. |

`AGENTS_OPENCODE_HOST_VERSION` overrides the detection. The install manifest records the
target, so uninstall removes the right keys.

## Key mapping

| Concern | v1 | v2 |
|---|---|---|
| Plugin key | `plugin` | `plugins` |
| Permission key | `permission` (object) | `permissions` (array of `{ action, resource, effect }`) |
| Permission actions | `bash`, `task`, `write`/`patch`, `doom_loop`, `lsp` | `shell`, `subagent`, `edit` |
| Command field | `subtask` | `subagent` (`subtask` is a deprecated alias) |
| Agent config | top-level `temperature`, `permission` | `request.body` |
| Compaction | `compaction.prune` | `{ auto, keep, buffer }` |

Converting the agent files to v2 form would break v1 hosts, which ignore the unknown key
and fall back to allowing everything. So the files stay in v1 form.

## v2 differences

- `request.body.temperature` is kept but not yet sent to the model.
- `doom_loop` is not a v2 action; the installer drops it from v2 output.
- `external_directory` defaults to allow on v2 (v1 asks). The kit sets it to `ask`, and
  the agent files deny it, so kit agents cannot reach other directories. To allow one,
  add an `external_directory` rule after `"*": "deny"` in the agent file.
- Top-level `subagent_depth` is ignored; use `experimental.subagent_depth`.
- Project `.opencode/skills/` is discovered automatically. Treat skills in an untrusted
  clone as untrusted content.

## How the kit is installed

The installer copies the agents, commands, skills, and config. A v2 plugin cannot
register agents, so the installer is required on both targets. The bundled plugin,
loaded from `.opencode/plugins/`, adds only the secret-read guard and a short block it
re-injects after compaction.

Listing the package as a plugin (`"plugin": ["agents-opencode"]` on v1, `"plugins"` on
v2) is retired. It still loads the guard in 4.x, with a warning, but delivers no agents,
commands, or skills, and 5.0 removes it. Run `npx agents-opencode --global` to migrate:
the installer removes the entry.

## Global config path and XDG

The global install goes to `$XDG_CONFIG_HOME/opencode` when `XDG_CONFIG_HOME` is an
absolute path, and to `~/.config/opencode` otherwise. If an install exists only at the
other path, the installer warns; re-run the global install. A legacy path that symlinks
to the active one is the same install. For cleanup, see
[Troubleshooting](/troubleshooting/#global-install-not-detected-after-setting-xdg_config_home).
