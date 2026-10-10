import { useHasPermission } from "./useHasPermission";

/**
 * Whether the current user may see money values (prices, cost, revenue).
 *
 * PRD §3/008: PPIC and Production work on the shop floor and must not see
 * money — no prices, no HPP, no revenue — so a screen that shows those figures
 * gates them behind this hook and renders `—` (or nothing) otherwise. The code
 * `finance.value.read` is what the backend enforces; this is the UI mirror.
 *
 * Superadmin holds `"*"`, so it always returns true for them.
 */
export function useCanSeeMoney(): boolean {
  return useHasPermission("finance.value.read");
}
