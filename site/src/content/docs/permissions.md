---
title: Permissions and guards
description: What each agent may do, how the secret-read guard works, and where its limits are.
---

The kit's agents read untrusted input: diffs, pull requests, fetched pages. Their
permissions, not their prompts, keep that input contained.

## Agent permissions

| Agent | Edit | Shell | Web | Subagents |
|---|---|---|---|---|
| `review` | no | no | no | none |
| `gatekeeper` | `.gate/outcome.txt` only | no | no | `review` only |
| `researcher` | no | no | yes | none |
| `brutal-critic` | no | no | fetch only | none |

`review` and `gatekeeper` cannot read `.git/`. All four deny reads of `.env`-style files
and allow the checked-in templates (`.env.example`, `.env.sample`, and the like).

## Changing a permission

Edit the installed agent file in `.opencode/agents/`. The agent file wins:
`agents.<id>.permissions` in `opencode.json` cannot override it, because rules resolve
base, global, project, config agent rules, then the agent markdown, and the last match
wins. A global `permission.skill` deny does not restrict a kit agent either. On v2, an
`integration.use` policy can hard-deny a skill.

**Allow always** in the TUI saves a project-scoped rule.

## The secret-read guard

The bundled plugin blocks `read` and `grep` of secret-style files: `.env`, `.env.*`,
`.envrc`, SSH keys (`id_rsa`, `id_ed25519`, `id_ecdsa`), `credentials.*`, `secrets.*`,
`.npmrc`, `.netrc`, and `.p12`, `.pfx`, `.jks`, `.keystore`, `.pem`, `.key` files.
Templates and public certificates (`*.pub`, `*.crt`, `ca.pem`, `fullchain.pem`, and
similar) stay readable.

It also scans shell commands for read and copy verbs, input redirection, and
interpreters such as Python, Node, Perl, Ruby, and PHP that name those
files, including heredoc bodies. To inspect a blocked file, open it outside the agent
session.

:::caution[Best effort, not a sandbox]
The scan does not evaluate the shell. These still get through:

- computed paths: variables (`f=.env; cat $f`), `$(…)` output, base64-decoded names,
  partial globs (`cat .e*`);
- a redirect target with mixed quoting, or one inside a `-c` string or backticks;
- backslash escapes (`cat .e\nv`) and ANSI-C strings (`$'\x2eenv'`);
- an interpreter named through a variable, or one it does not list (`tclsh`, `nl`);
- shell aliases and functions.

`grep` as a tool is blocked only when its path names a secret file. OpenCode's `--auto`
approves every `ask`-level command, so under `--auto` the guard is the only barrier;
explicit `deny` rules still apply. For real isolation, run in a container or a workspace
without secrets.
:::
