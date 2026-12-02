---
description: Perform comprehensive security audit of code and infrastructure
agent: review
subtask: true
---

# Security Audit

Review the scope below through the `security` lens. Deterministic scanners find most
known issues faster and more reliably than a model: when their output is available
(secret scan, dependency audit, Semgrep or CodeQL), cite it and focus on what they
cannot see, such as authorization logic, trust boundaries, and unsafe defaults.

Scope (files, directories, or a description; there is no patch): $ARGUMENTS

With no scope given, ask the user for one. To review staged changes, use `/review-gate`.
