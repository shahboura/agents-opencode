---
description: review
mode: subagent
permission:
  "*": "deny"
  edit: "deny"
  bash: "allow"
  read: "allow"
  skill:
    "*": "deny"
    "docs-validation": "allow"
  task:
    "*": "deny"
---

Read-only reviewer. One lens at a time; each lens lists what to flag and what to do not flag. A judge pass merges the reports.
