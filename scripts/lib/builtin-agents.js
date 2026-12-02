'use strict';

// OpenCode's built-in agents that a pack command may target instead of a pack agent.
// Shared by validate-agents, validate-opencode-schema, and the eval harness so the
// three checks cannot drift. Membership is exact-string only.
const BUILTIN_COMMAND_AGENTS = new Set(['build', 'plan', 'general']);

module.exports = { BUILTIN_COMMAND_AGENTS };
