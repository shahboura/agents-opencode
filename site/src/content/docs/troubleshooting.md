---
title: Troubleshooting
description: Fixes for install, permission, and review problems, starting with the command to run first.
---

Start with `npx agents-opencode --status`: it shows which scopes are installed.

## Install

### Agents or commands not showing up

- Check that the files exist in `.opencode/agents/` and `.opencode/commands/`.
- Restart OpenCode.
- Agent frontmatter needs `description` and `mode`; command frontmatter needs
  `description` and `agent`.

### Installation fails

- Check that Node.js 24 or newer and npm are on PATH.
- Check that the npm registry is reachable.

### Uninstall does not seem to work

`npx agents-opencode --uninstall` removes only the current project's install. Add
`--global` for the global one, or `--all` for both. While a global install remains,
OpenCode keeps loading its agents.

### Global install not detected after setting XDG_CONFIG_HOME

- If you set `XDG_CONFIG_HOME` after installing, the install sits at `~/.config/opencode`
  while OpenCode reads `$XDG_CONFIG_HOME/opencode`, and the installer warns. See
  [Global config path and XDG](/opencode-v1-v2-support/#global-config-path-and-xdg).
- Re-run the global install to populate the active path.
- Then remove the stale install:
  - If the legacy path is a symlink, remove the link itself with no trailing slash:
    `unlink <path>` on macOS/Linux, `cmd /c rmdir "<path>"` (no `/s`) on Windows. Do not use
    `rm -rf <path>/`, `rmdir /s`, or PowerShell `Remove-Item -Recurse` on the link — they
    can follow the link and delete its target.
  - Otherwise, move the directory aside, or uninstall it with
    `npx agents-opencode --uninstall --global` after clearing `XDG_CONFIG_HOME` for that
    command (it then targets `~/.config/opencode`, backs up managed files to
    `~/.config/opencode/.backups/`, and prunes the managed directories).

### Restore from installer backups

Backups live in `.backups/` in the install directory: `<project>/.opencode/` or the global
config directory. Open the latest session folder, read `backup-manifest.json`, and copy
the files back to the paths it lists. The installer keeps at most 10 sessions and deletes
any older than 30 days.

### Config changed unexpectedly

Only `$schema`, the plugin key, and permission defaults are written; see
[Install reference](/getting-started/#install-reference). The backup holds the previous
file.

### Skills not loading

- Skills load through an agent, not from the TUI: ask for one by name ("use the
  alignment skill").
- Check that `.opencode/skills/<name>/SKILL.md` exists and its `name` matches the folder.

## Permissions

### Agent refuses to read a file that looks like a secret

The plugin's secret-read guard blocked it. Open the file outside the agent session. What
the guard blocks, and what gets past it, is on
[Permissions and guards](/permissions/#the-secret-read-guard).

### Agent permissions denied

- Change the rule in the agent file; `opencode.json` cannot override it. See
  [Permissions and guards](/permissions/#changing-a-permission).

### Working in a git worktree

Allow the worktree root with an `external_directory` rule in the agent file (see
[OpenCode v1 and v2](/opencode-v1-v2-support/#v2-differences)).

## Review gate

### `/review-gate` says nothing is staged

It reviews only the staged diff. Stage the change with `git add` and run it again.

### A lens returns `INSUFFICIENT_DIFF`

It is not a pass: `.gate/review.patch` was missing or empty. Re-stage and run the gate
again.

### `ai-review` did not run on a pull request

It runs only after `checks`, `secrets`, `dependencies`, and `semgrep` pass, never on a
draft, and never on a pull request from a fork, which gets no secrets. See
[CI enforcement](/ci/#limits).
