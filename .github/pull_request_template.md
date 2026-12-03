## Summary

- [ ] Briefly describe what changed and why.

## Lens summary

<!-- Paste the output of `npm run gate:summary`. -->

- [ ] Risk path: I read the diff (only if the summary flags a risk path)

## Test plan

- [ ] `npm run doctor`
- [ ] Any additional checks run (if applicable):

## Agent Behavior & Policy Impact

- [ ] No agent behavior/policy changes
- [ ] Agent prompt/instruction behavior changed
- [ ] Agent permissions changed (`permission`, `permission.skill`, `permission.task`)
- [ ] Command routing/metadata changed (`.opencode/commands/*.md`)
- [ ] Skill scope/allowlist changed

If any box above (except "No agent behavior/policy changes") is checked, summarize impact:

<!-- Describe affected agents/commands/skills and expected behavior changes -->

## Risk & Rollback

- Risk level: [low / medium / high]
- Rollback approach:

<!-- Example: revert commit <sha>, disable workflow gate, etc. -->
