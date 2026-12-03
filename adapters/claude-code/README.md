# Claude Code Plugin

Install the agents-opencode skill pack for Claude Code.

## Install

```bash
# Add the marketplace (one-time — resolves to github.com/shahboura/agents-opencode-claude)
/plugin marketplace add shahboura/agents-opencode-claude

# Install the plugin
/plugin install agents-opencode@shahboura
```

10 on-demand skills covering:

- **Specify:** alignment, decision grounding, code-change impact
- **Discipline:** systematic debugging, test-driven development, verification before completion, writing for agents
- **Content:** blogging, career writing, content critique

Skills load on demand — no context cost until invoked.

## Update

```
/plugin update agents-opencode@shahboura
```

## Publish (maintainers)

```bash
# Generate the distribution
./adapters/claude-code/generate.sh dist --verify

# Push to the marketplace repo
cp -r dist/* ../agents-opencode-claude/
cd ../agents-opencode-claude && git add -A && git commit -m "release v$(node -e "console.log(require('./package.json').version)")" && git push
```
