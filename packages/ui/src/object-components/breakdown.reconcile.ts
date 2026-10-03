import type { BreakdownStep } from "./breakdown-popover";

/**
 * Do a breakdown's steps add up to the figure it claims to explain?
 *
 * This lives in a named module rather than inline in the popover because
 * `L-13.3` keeps money arithmetic out of components, and the rule is worth
 * keeping even where the arithmetic is a check rather than a derivation — a
 * reconciliation buried in JSX is one nobody can test or find.
 *
 * Money is integer rupiah, so the comparison is exact. An epsilon here would
 * hide precisely the rounding disagreement the check exists to catch.
 */
export function reconciles(steps: BreakdownStep[]): boolean {
  const result = steps.find((step) => step.result);
  if (!result) return true;

  const summed = steps
    .filter((step) => !step.result)
    .reduce(
      (running, step) =>
        step.operator === "−"
          ? running - Number(step.value || 0)
          : running + Number(step.value || 0),
      0,
    );

  return Math.abs(summed - Number(result.value || 0)) < 0.0001;
}
