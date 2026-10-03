import type { ReactNode } from "react";
import { cn } from "@ozwals/utils";
import { Caption } from "../typography";

/**
 * A named control outside a form — a filter bar's period, a report's branch,
 * a terminal's warehouse picker (`C-FilterField`).
 *
 * Inside a `react-hook-form` form the `*Field` components carry the label,
 * the error and the description. A filter has no error and no form, but it
 * still has a name — and a bare `<Select aria-label>` with a width typed onto
 * it is how every filter bar ends up a slightly different width from the
 * next. This is the one wrapper: it names the control (visibly, or for
 * assistive tech only where the first option already says it — "All
 * periods"), and it owns the width, on a step scale, full width once the bar
 * stacks on a phone.
 *
 * The child is the control itself — `Select`, `MultiSelect`, `Input` — which
 * already fills its container.
 */

const WIDTH = {
  xs: "sm:w-32",
  sm: "sm:w-36",
  md: "sm:w-40",
  lg: "sm:w-48",
  xl: "sm:w-60",
  "2xl": "sm:w-72",
  "3xl": "sm:w-96",
  fill: "sm:min-w-0 sm:flex-1",
} as const;

export type FilterFieldWidth = keyof typeof WIDTH;

export function FilterField({
  label,
  labelHidden = false,
  width = "md",
  labelTone,
  children,
  className,
}: {
  label: string;
  /**
   * For a filter bar, where the control's own first option says what it is
   * and a visible label per control would double the bar's height.
   */
  labelHidden?: boolean;
  width?: FilterFieldWidth;
  /** `warning` when the label is the news — "Differs from the book — why?". */
  labelTone?: "warning" | "danger";
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn("block w-full min-w-0", WIDTH[width], className)}
      data-component="filter-field"
    >
      <Caption as="span" tone={labelTone} className={labelHidden ? "sr-only" : "mb-1.5 block"}>
        {label}
      </Caption>
      {children}
    </label>
  );
}
