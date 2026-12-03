---
title: Troubleshooting
description: Common issues and solutions for OpenCode agent configurations.
sidebar:
  order: 7
---

## Common Issues

:::tip[What you get]
- The failure modes that actually happen, with the fix for each.
- Which diagnostic command to run before guessing.
:::

### Agents not showing up

- Verify agent files exist in `.opencode/agents/*.md`
- Reload OpenCode / editor
- Check that frontmatter has `description` and `mode` fields

### Agent ignores standards

- Run `/init` to create `AGENTS.md`
- Add project context to `AGENTS.md`
- Check that instruction files exist in `.opencode/instructions/`

### Tests failing after changes

- Ask the agent to fix with error output
- Include the full error message for context

### Commands not showing

- Verify command files in `.opencode/commands/*.md`
- Reload OpenCode
- Check that the command file has valid frontmatter (`description`, `agent`)

### Installation fails

- Ensure Node.js/npm is installed
- Check internet connectivity for npm registry access
- Try `npx agents-opencode --global` instead of curl

### Uninstall does not seem to work

- Check active scope with `npx agents-opencode --status`
- Default `npx agents-opencode --uninstall` only targets the current project scope
- Use `npx agents-opencode --uninstall --global` to remove global install
- Use `npx agents-opencode --uninstall --all` to remove both global and project scopes
- If global is still installed, OpenCode may continue loading global agents/config

### Global install not detected after setting XDG_CONFIG_HOME

- OpenCode reads its global config from `$XDG_CONFIG_HOME/opencode` when `XDG_CONFIG_HOME` is set
  to an **absolute** path; empty or relative values fall back to `~/.config/opencode`.
- If you set `XDG_CONFIG_HOME` after installing, an install may exist at the legacy path but not
  the active path (split-brain); the installer prints a warning. See
  [Global config path and XDG](/opencode-v1-v2-support/#global-config-path-and-xdg) for how the
  installer resolves both paths.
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

### How do I restore from installer backups?

- Project scope backups are in `<project>/.opencode/.backups/`
- Global scope backups are in the active global config dir (`.backups/`): `$XDG_CONFIG_HOME/opencode/`
  when `XDG_CONFIG_HOME` is an absolute path, otherwise `~/.config/opencode/`
- Open the latest session folder and inspect `backup-manifest.json`
- Copy the backed-up files back to their original paths listed in the manifest
- Retention keeps the latest 10 sessions and sessions newer than 30 days

### Existing provider/model config changed unexpectedly

- Installer only manages its target's keys: `$schema`, the plugin key (`plugin` on v1 /
  `plugins` on v2), and permission defaults (`permission` on v1 / `permissions` on v2);
  other keys are never written.
- On v1 the default permission keys include `external_directory` and `doom_loop`; `doom_loop`
  is not a v2 permission action and is dropped when emitting a v2 target.
- Existing `provider`, `model`, `instructions`, `share`, and `compaction` values are preserved.
- Re-run install with `--project` or `--global` and check logs for `Updated config safely`.

### Agent refuses to read a file that looks like a secret

- The runtime plugin blocks reads and grep searches of secret-style files: `.env`, `.env.*`,
  `*.env`, `.envrc`, `.envrc.*`, `id_rsa`, `id_ed25519`, `id_ecdsa`, `credentials.json`,
  `credentials.yaml`, `credentials.yml`, `secrets.yaml`, `secrets.yml`, `secrets.json`,
  `.npmrc`, `.netrc`, `.p12`, `.pfx`, `.jks`, `.keystore`, `.pem`, and `.key`.
- Checked-in templates (`.env.example`, `.env.sample`, `.env.template`, `.env.dist`,
  `.env.defaults`) and public certs (`*.pub`, `*.crt`, `*.cer`, `*.cert`, `ca.pem`,
  `cert.pem`, `certificate.pem`, `chain.pem`, `fullchain.pem`) remain readable.
- Shell commands are scanned too: read/copy verbs, input redirection (`cat < .env`), and
  interpreter references (`python3 -c`, `node -e`, heredocs). The scan is best-effort, not a
  sandbox.
- Pattern and script operands of `grep`/`sed`/`awk` are text, not paths, so a regex or code
  snippet mentioning `.env` does not block the command. File operands still count, including
  `-f`/`--file`, `--exclude-from`, and `--include` values. A script that reads a file itself
  (`sed -n '1r .env'`, awk `getline`) is not inspected.
  A quoted pattern that contains a space and has no file operand can still block
  (fail-closed); keep such patterns simple or pass the file operand explicitly.
- When an interpreter is detected anywhere in the command, its text is scanned,
  heredoc bodies included. `.env`, `.envrc`, and credential filenames block; a bare
  `.key` identifier passes unless it is quoted, path-like, or an option value
  (`--env-file=server.key`), so `o.key` passes while `open('server.key')` blocks. A bare
  unquoted `.key` argv path is not inspected. Common readers (`rg`, `bat`, `xxd`,
  `base64`, `od`, `strings`) are checked for explicit file operands;
  recursive searches rely on ignore rules.
- `grep` as a tool is blocked only when its `path` names a secret file; directory or pathless
  searches are not filtered (the guard is best-effort).
- A saved `read` approval ("Allow always") is project-scoped; whether it overrides a configured
  `deny` is untested here (PERM-2). The plugin guard is the runtime backstop.
- To inspect a blocked file, open it outside the agent session.

#### Known limitations of the shell guard

The shell scan does not evaluate the shell. It catches words split by quotes
(`cat .""env`, `p'ython'`) and Python (python, `python3`, `py`, `pypy`), `node`, `nodejs`, `perl`, `ruby`,
`deno`, `bun`, `php`, `lua`, and `luajit` references. So
`cp .env.example .env && php artisan …` blocks; run the two steps separately. These
still bypass it:

- encoded or computed paths: variables (`f=.env; cat $f`), `$(…)` output
  (`cat $(echo .env)`), nested `$(…)`, base64-decoded names, partial globs (`cat .e*`);
- a redirect whose target mixes quoting (`sort < .e"nv"`), or that sits inside a
  `-c` string or a backtick body (`bash -c 'wc -c < .env'`);
- backslash escapes inside a word (`cat .e\nv`) and ANSI-C strings (`$'\x2eenv'`);
- an interpreter named through a variable (`"$PY" -c …`);
- interpreters and readers it does not list (`tclsh`, `nl`, and others);
- shell aliases and functions.

OpenCode v2 `--auto` approves `ask`-level shell commands, so under `--auto` the guard is
the only barrier. Use a sandbox (a container or a workspace without secrets) for real
isolation.

### Skills not loading

- Skills are invoked through agents, not directly from the TUI
- Ask an agent to use the skill by name (e.g., "Use the alignment skill")
- Verify skill files exist in `.opencode/skills/[skill-name]/SKILL.md`
- Confirm the requested skill matches the active task domain (skills load on demand)
- Note: this repository ships **core-only skills**; if a skill is neither in the pack nor
  provided by the host, it will not be available.

### Skill permission denied

- Check `permission.skill` in the agent file (agent rules win over global rules)
- Pack agents default to `"*": "allow"`; a v2 `integration.use` policy can still hard-deny the skill
- Ensure a deny baseline is followed by an explicit allow for the required skill
- Verify skill name matches directory and frontmatter `name`

### Context file too large

- Run `node scripts/check-context-size.js` to check size
- The script auto-prunes `AGENTS.md` when it exceeds 100 KB
- Keep milestone entries concise (3-5 bullets max)

### Agent permissions denied

- Check the `permission` section in the agent's `.md` file
- `"deny"` blocks the action entirely; `"ask"` prompts for confirmation
- Edit the agent file to change permission levels
- `agents.<id>.permissions` in `opencode.json` cannot override a pack agent - the markdown rule
  is applied last. See [Customization](/customization/#permission-overrides).
- An environment-variable assignment (`VAR=value` in front of the command) stops every allow
  rule from matching, and an approval is keyed to that exact string (for example
  `PLAYWRIGHT_BROWSERS_PATH=... ./node_modules/.bin/playwright test`). Put non-secret env vars
  in the host environment (shell profile or CI) or the project's test script; the Playwright
  config runs too late for `PLAYWRIGHT_BROWSERS_PATH`. Keep the browser cache private and
  user-owned — Playwright executes the binaries there.

### Working in a git worktree

- Pass the worktree as the command's `workdir` instead of prefixing with `cd`; a `cd ... && ...`
  line does not match the allowlist.
- Allow the worktree root in `external_directory` (environment/box config, plus an agent-level
  rule if the pack agent denies it - see [OpenCode v1/v2 Support](/opencode-v1-v2-support/)).
- If large tool output must be re-read, allow the tool-output directory as well.
- `rm -rf` is denied. Use the sanctioned cleanup instead: a project clean script (`pnpm clean`)
  or `mv` the directory aside.
- Saved approvals ("Allow always") are project-scoped and are the intended relief for repeated
  prompts; a saved rule does not override a configured `deny` per OpenCode's docs (not yet
  tested here - PERM-2).

## Help

- [Getting Started](/getting-started/)
- [Agents](/agents/)
- [Commands & Skills](/commands/)

## Verify It Worked

```bash
npm run doctor
```

Exits 0 when the repository is healthy; failures name the check.
