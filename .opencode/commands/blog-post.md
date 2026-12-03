---
description: Write a blog post on a given topic with research and fact validation
agent: build
subtask: false
---

# Blog Post Creation

Write a complete blog post on the topic or outline below.

## Process

1. Load the `blogger` skill and follow its Voice, Claims, and Anti-slop rules.
2. **Research:** gather current information with web fetch; cross-check each factual
   claim against 2+ sources and date it.
3. **Outline:** follow the blog defaults in the skill's `references/formats.md`.
4. **Draft** the post.
5. **Check:** run the skill's `slop-check.mjs` on the draft; fix or justify each hit.
6. **Review:** send the draft to `@brutal-critic` with the target reader and goal, then
   apply the fixes it lists.

## Topic

$ARGUMENTS
