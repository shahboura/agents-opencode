---
title: Agents
description: The kit's review, CI, research, and critique agents - what each one does and when to use it.
tableOfContents: false
---

The kit ships three read-only subagents and one CI runner. Writing code is left to
OpenCode's built-in `build` and `plan` agents; these agents judge and ground the work.

<div class="agent-grid">
  <a class="agent-card agent-card--lead" href="#review">
    <span class="agent-card__role">Reviews</span>
    <strong>review</strong>
    <p>Judges a frozen diff through one lens per task, then merges the reports. It has no
    edit or shell tool.</p>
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
    <p>Runs the lenses on a pull request; writes only the outcome file.</p>
    <span class="agent-card__badge">no shell · no web</span>
  </a>
</div>

## review

Each brief names one lens. Each lens lists what to flag and what not to, so lenses do
not repeat each other or report what a script already checks. A `judge` brief merges 3
or more lens reports into one outcome.

Run it through `/review-gate`, the [CI workflow](/ci/), or an
[ad-hoc review command](/commands/#review-commands). The lenses are listed on
[Review gate](/review-gate/#which-lenses-run).

## gatekeeper

The CI runner for the kit's `review-gate` workflow. It picks the lenses the way
`/review-gate` does, dispatches them on a pull request, and writes `.gate/outcome.txt`.
Its permissions keep a hostile diff contained: no shell, no web, and one writable file.
See [Permissions and guards](/permissions/).

## researcher

Read-only research against primary sources. Use it when a decision is expensive to
reverse; the `decision-grounding` skill dispatches it.

## brutal-critic

An extra for prose, not code: grades a draft against a rubric and returns line-cited
fixes. `/content-review` runs it, and `/blog-post` sends its draft to it. See
[Extras](/commands/#extras-content-tools).
