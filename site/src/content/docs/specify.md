---
title: Plans and acceptance
description: Write down what done means, and how to check it, before the code is written.
---

Before the code, write `.gate/plan.md` with what "done" means and the commands that
prove it. The review judges the diff against it.

## The plan file

```markdown
## Acceptance
- the endpoint returns 200 for a valid token
- an audit row is written for every attempt

## Checks
- run: npm test
- expect: exit 0
```

- `## Acceptance` lists observable criteria, one per line.
- `## Checks` pairs every `- run:` line with an `- expect:` line.

`/review-gate` runs each check before any lens starts, and stops on the first failure.
The `requirements` lens then judges the diff against the acceptance criteria that no
check decides: behavior, wording, scope. In CI, the lenses read `.gate/plan.md` when the
pull request includes it.

## Settle the request first

When a request has more than one reading, or nobody can say what done looks like, ask
the `build` or `plan` agent to use the `alignment` skill. It asks every open decision in
one round, each with a recommended answer, and returns a decision list that seeds the
plan.

For a choice that is expensive to reverse, such as a public API, a schema, or auth, use
[decision grounding](/decision-grounding/) to check it against current sources.

## Skills for the writing agent

`test-driven-development`, `systematic-debugging`, `verification-before-completion`,
`code-change-impact`, and `writing-for-agents` load on demand in OpenCode's own agents.
See [Skills](/commands/#skills).
