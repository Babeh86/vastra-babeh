/**
 * Shared guard rules for coding agents — one source of truth used by both
 * the Claude Code hook (.claude/hooks/block-docker.mjs) and the OpenCode
 * plugin (.opencode/plugins/guards.js). Pure string checks: instant.
 */

/**
 * Local development never builds or runs Docker (the Dockerfile is deploy
 * only). Matches `docker` in COMMAND position only — start of a line or after
 * ; && || | ( $( , optionally behind env assignments / sudo — so text that
 * merely mentions "docker build" (docs, heredocs, commit messages) passes.
 * `ALLOW_DOCKER=1` in the command is the deliberate override.
 */
const DOCKER_AT_COMMAND =
  /(?:^|[;&|]\s*|\$?\(\s*|\n\s*)(?:sudo\s+)?(?:[A-Z_][A-Z0-9_]*=\S*\s+)*(?:docker\s+(?:compose\s+)?(?:build|run|up)|docker-compose\s+(?:build|run|up))\b/;

export const DOCKER_BLOCK_MESSAGE =
  "Blocked: Docker is for deploy only in this repo. Verify locally with `pnpm check` and `pnpm dev`. " +
  "If the user explicitly asked to test the deploy image, prefix the command with ALLOW_DOCKER=1.";

/** Returns the reason to block `command`, or null when it may run. */
export function checkCommand(command = "") {
  if (DOCKER_AT_COMMAND.test(command) && !/\bALLOW_DOCKER=1\b/.test(command)) return DOCKER_BLOCK_MESSAGE;
  return null;
}
