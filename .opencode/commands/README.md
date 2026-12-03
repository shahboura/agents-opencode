# OpenCode Commands

Commands for the review and gate kit. Type `/command-name` in the OpenCode TUI to run.

## Available Commands

### Review

| Command | Description | Agent |
| --------- | ------------- | ------- |
| `/review-gate` | Freeze the staged diff, run checks, dispatch the risk-tiered lenses, judge when 3+ run | build |
| `/code-review` | Review code through the code and security lenses | review |
| `/security-audit` | Review through the security lens, citing scanner output | review |
| `/architecture-review` | Validate system/feature design for robustness and scalability | review |
| `/design-audit` | Compare current design references with DESIGN.md (max 3 sourced proposals) | researcher |

### Content Creation

| Command | Description | Agent |
| --------- | ------------- | ------- |
| `/blog-post` | Write a blog post with research and fact validation | build |
| `/content-review` | Review content with harsh but constructive criticism | brutal-critic |

## Usage

Type `/` followed by the command name in the OpenCode TUI:

```
/review-gate
/code-review
```

Pass command arguments directly after the command name:

```
/architecture-review Context: Migrating from monolith to microservices
/blog-post How to build REST APIs with Go
```

## Creating New Commands

1. Create `.opencode/commands/your-command.md`
2. Add frontmatter:
   ```yaml
   ---
   description: What this command does
   agent: recommended-agent
   subtask: true
   ---
   ```
3. Write the prompt template as markdown body
4. Test with `/your-command` in the TUI

Commands that only call one subagent use `subtask: true`. `/review-gate` and `/blog-post`
use `subtask: false`: they run on `build` and dispatch subagents themselves.

See [OpenCode Commands docs](https://opencode.ai/docs/commands/) for full reference.
