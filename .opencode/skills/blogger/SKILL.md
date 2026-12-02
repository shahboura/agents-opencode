---
name: blogger
description: Drafts and revises blog posts, video and podcast scripts, and LinkedIn posts in a concise, sourced voice. Use when the user asks to write, outline, edit, or tighten publishable content; for resumes, cover letters, and bios use career-writing.
license: MIT
compatibility: opencode
metadata:
  author: shahboura
  version: "3.0.0"
  audience: developers
  workflow: content-creation
---

## What I do
- Apply one voice standard across blog, video, podcast, and social posts
- Enforce claim sourcing and explicit uncertainty
- Keep channel formats as defaults in a reference file, not as laws in the skill body

## When to use me
Use this when drafting or revising content: blog posts, video and podcast scripts, and
LinkedIn posts. Career material (resumes, cover letters, bios) uses `career-writing`,
which applies the Voice and Anti-slop rules below.

## Voice
- Short sentences by default. Vary rhythm deliberately; a word cap is a default, not a law.
- Active voice. One idea per paragraph.
- Concrete nouns and specific numbers over abstractions.
- Bullets for steps and options; prose for reasoning.
- Say the thing in the first two sentences. No warm-up paragraph.

## Claims and evidence
- Cross-check factual claims against 2+ reputable sources and link them.
- Date every time-sensitive fact; undated claims read as current when they are not.
- State uncertainty explicitly. Never present an unverified claim as settled.
- Finance: include risk, historical context, and dated sources.
- Leadership: draw on real experience; generic advice is the failure mode.

## Anti-slop

Structure:
- No throat-clearing ("In today's fast-paced world", "It's no secret that") and no
  signposting ("Let's dive in", "In this post, we'll explore").
- Do not restate the heading in the first sentence, or the post in a closing summary.
- No rule-of-three padding or list-filler to hit a word count.
- No "It's not X, it's Y" reversals unless X is a belief the reader actually holds.
- No call to action unless the piece was asked to have one.

Words:
- Cut inflated vocabulary: delve, tapestry, testament, landscape, realm, pivotal,
  seamless, robust, game-changer, unlock, elevate, and "navigate" used figuratively.
  Use the plain word or a concrete one.
- No stacked hedges ("may potentially", "could possibly"); state the uncertainty once.
- No vague attribution ("experts say", "studies show"); name and link the source.

Formatting:
- Bold only the one phrase a skimmer must not miss; no emoji headings.
- Em dashes sparingly; most can be a full stop or a comma.

Every sentence: delete it if its removal loses nothing. Prefer one strong example over
three weak ones.

Run `node .opencode/skills/blogger/scripts/slop-check.mjs <file>` on a draft for the
word-level checks; it lists each hit by line. Judgement-level checks stay with the
`brutal-critic` review.

For a broader pattern catalogue, a third-party anti-slop skill (for example
`hardikpandya/stop-slop`) can be installed alongside this one. Pin a version and read
it before installing; where it conflicts with these rules, these rules win.

## Formats
Load [references/formats.md](references/formats.md) for per-channel defaults
(blog, YouTube, podcast, SEO). Those numbers are starting points. Deviate when the
idea needs it, and note why.

## Validation
1. Run `slop-check.mjs` and fix or justify each hit.
2. Send the draft to `@brutal-critic` with the target reader and goal.
