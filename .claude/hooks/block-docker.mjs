#!/usr/bin/env node
/**
 * Claude Code PreToolUse(Bash) hook. Rules live in scripts/agent/guards.mjs
 * (shared with the OpenCode plugin). Exit 2 = block, message on stderr.
 */
import { checkCommand } from "../../scripts/agent/guards.mjs";

let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  let command = "";
  try {
    command = JSON.parse(input)?.tool_input?.command ?? "";
  } catch {
    process.exit(0);
  }
  const reason = checkCommand(command);
  if (reason) {
    console.error(reason);
    process.exit(2);
  }
  process.exit(0);
});
