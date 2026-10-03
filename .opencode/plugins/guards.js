/**
 * OpenCode plugin — same guard rules as the Claude Code hook
 * (scripts/agent/guards.mjs). Throwing in `tool.execute.before` blocks the call.
 * Instant string check; nothing else runs automatically during development.
 */
import { checkCommand } from "../../scripts/agent/guards.mjs";

export const ProjectGuards = async () => ({
  "tool.execute.before": async (input, output) => {
    if (input.tool !== "bash") return;
    const reason = checkCommand(output?.args?.command ?? "");
    if (reason) throw new Error(reason);
  },
});
