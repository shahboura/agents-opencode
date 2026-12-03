---
title: Tuning the gate
description: Read each lens report as cost and value, and move what a script can catch out of the lenses.
---

## What you have today

Each lens report ends with two counts: `findings` and `script-catchable`, the findings a
linter, test, or scanner could have caught. `/review-gate` shows both per lens, and in CI
they appear in the pull request comment. Neither is stored: the kit records no metrics
in your repository.

## How to act on it

- **Mostly script-catchable:** add that check to a CI job, then add the pattern to the
  lens's do-not-flag list. The lens stops paying for what a script decides.
- **Rarely finds anything on a kind of change:** stop running that lens on it.
- **Re-reviews:** fixes need only the lenses whose `critical` or `high` findings were
  fixed. See [Fixing findings](/review-gate/#fixing-findings).

## Planned

Collecting these counts from CI runs, with token cost and a label for whether each
finding was useful, is tracked in
[#193](https://github.com/shahboura/agents-opencode/issues/193). Until it ships,
read the counts from the pull request comments.
