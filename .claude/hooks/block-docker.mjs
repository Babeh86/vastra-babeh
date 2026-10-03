#!/usr/bin/env node
/**
 * PreToolUse(Bash) guard: local development never builds or runs Docker —
 * the Dockerfile is for deploy only (see AGENTS.md). Instant (string check).
 *
 * Only blocks `docker` in COMMAND position (start of a line or after ; && || | ( $(
 * optionally behind env assignments / sudo), so text that merely mentions
 * "docker build" — docs, heredocs, commit messages — passes.
 *
 * Override deliberately with ALLOW_DOCKER=1 in the command, e.g. when the
 * user explicitly asks to test the deploy image.
 */
let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  let cmd = "";
  try {
    cmd = JSON.parse(input)?.tool_input?.command ?? "";
  } catch {
    process.exit(0);
  }
  const atCommand = /(?:^|[;&|]\s*|\$?\(\s*|\n\s*)(?:sudo\s+)?(?:[A-Z_][A-Z0-9_]*=\S*\s+)*(?:docker\s+(?:compose\s+)?(?:build|run|up)|docker-compose\s+(?:build|run|up))\b/;
  if (atCommand.test(cmd) && !/\bALLOW_DOCKER=1\b/.test(cmd)) {
    console.error(
      "Blocked: Docker is for deploy only in this repo. Verify locally with `pnpm check` and `pnpm dev`. " +
        "If the user explicitly asked to test the deploy image, prefix the command with ALLOW_DOCKER=1.",
    );
    process.exit(2);
  }
  process.exit(0);
});
