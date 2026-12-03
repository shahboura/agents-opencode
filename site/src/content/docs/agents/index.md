---
title: Agents
description: Four specialist agents — what each one owns, its tools, and when to use it.
sidebar:
  label: Overview
  order: 3
tableOfContents: false
---

The kit ships three read-only subagents and one CI runner. Writing code is left to
OpenCode's built-in `build` and `plan` agents; these agents judge and ground the work.

<div class="agent-grid">
  <a class="agent-card agent-card--lead" href="#review">
    <span class="agent-card__role">Reviews</span>
    <strong>review</strong>
    <p>Judges a frozen diff through one lens at a time; a judge pass merges the reports
    when 3 or more lenses ran. It has no edit or shell tool.</p>
    <span class="agent-card__badge">read-only</span>
  </a>

  <a class="agent-card" href="#researcher">
    <span class="agent-card__role">Grounds decisions</span>
    <strong>researcher</strong>
    <p>Checks high-stakes choices against primary sources instead of memory.</p>
    <span class="agent-card__badge">web</span>
  </a>

  <a class="agent-card" href="#brutal-critic">
    <span class="agent-card__role">Scores drafts</span>
    <strong>brutal-critic</strong>
    <p>Grades content against a rubric with line-cited fixes.</p>
    <span class="agent-card__badge">read-only</span>
  </a>

  <a class="agent-card" href="#gatekeeper">
    <span class="agent-card__role">Runs the gate in CI</span>
    <strong>gatekeeper</strong>
    <p>Dispatches the risk-tiered lenses (and a judge when 3 or more run) on a pull request; writes only the outcome file.</p>
    <span class="agent-card__badge">no shell · no web</span>
  </a>
</div>

## review

Each brief names one lens: `requirements`, `code`, `security`, `architecture`,
`ux-responsive`, or `ponytail`. Each lens lists what to flag and what not to, so lenses
do not repeat each other or report what a script already checks. Every gated change gets
`security` and `code`; the rest run by risk (see [Tiering](/review-gate/#tiering)). When 3
or more lenses ran, a `judge` brief merges the reports into one outcome: approve, approve
with comments, or changes requested.

Run it through `/review-gate` (local), the CI template (enforcing), or `/code-review`
for an ad-hoc scope. See [Review gate](/review-gate/).

## gatekeeper

The CI runner for the kit's reusable `review-gate` workflow. It dispatches the risk-tiered
lenses (and the judge when 3 or more run) on a pull request and writes `.gate/outcome.txt`.
Its permissions, not its prompt, keep a hostile diff contained: no shell, no web
access, and `.gate/outcome.txt` is the only file it may edit. Locally, use `/review-gate` instead.

## researcher

Read-only research against primary sources. Use it when a decision is expensive to
reverse; the `decision-grounding` skill dispatches it.

## brutal-critic

Grades a draft against a rubric and returns line-cited fixes.

## Content writing

No dedicated agent: `/blog-post` runs on the built-in `build` agent with the `blogger` skill
(`career-writing` for resumes, cover letters, and bios) and sends the draft to `brutal-critic`.
