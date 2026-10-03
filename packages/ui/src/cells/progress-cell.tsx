import type { Decimal } from "@ozwals/types";
import { useFormatters, cn } from "@ozwals/utils";

/**
 * How far through something is: delivered of ordered, paid of total,
 * produced of planned.
 *
 * Both numbers are shown, not just the bar. "84 of 120" answers a question
 * the bar only gestures at, and it is the number someone will type into an
 * email.
 *
 * Over-delivery is real — 125 of 120 happens — so the bar clamps while the
 * figures do not, and the overrun is marked rather than hidden.
 */
export function ProgressCell({
  value,
  total,
  uom,
  format = "quantity",
  currency,
  figures = true,
  label,
  className,
}: {
  /** Decimal strings — quantities or amounts. */
  value: Decimal | number | string;
  total: Decimal | number | string;
  uom?: string;
  /**
   * `quantity` (default) formats with the unit's precision. `currency`
   * formats both figures as money — paid of total, invoiced of ordered —
   * so a bar over rupiah does not read "12,500,000 / 40,000,000" with no
   * currency and no grouping the reader expects.
   */
  format?: "quantity" | "currency";
  /** For `format="currency"`; defaults to the company currency. */
  currency?: string;
  /**
   * `false` draws the bar alone. Only where the figures are already on the
   * same row in their own columns — otherwise "84 of 120" is the answer the
   * bar only gestures at, and it must stay.
   */
  figures?: boolean;
  /**
   * The accessible name when the figures are hidden or need words
   * ("84 of 120 delivered"). Defaults to "<value> of <total>".
   */
  label?: string;
  className?: string;
}) {
  const { formatQuantity, formatCurrency } = useFormatters();
  const show = (v: Decimal | number | string) =>
    format === "currency" ? formatCurrency(v, currency) : formatQuantity(v, uom);
  // The only place a float is allowed on this path, and only because what it
  // produces is a CSS width in percent: a progress bar half a pixel off is
  // invisible, whereas the figures beside it are formatted from the decimal
  // strings themselves and stay exact. Never widen this to compute
  // a displayed amount.
  const ratioForDisplay = Number(total) > 0 ? Number(value) / Number(total) : 0;
  const over = ratioForDisplay > 1;
  const width = Math.min(Math.max(ratioForDisplay, 0), 1) * 100;

  return (
    <span className={cn("block min-w-24", className)} data-cell="progress">
      {figures ? (
        <span className="flex items-baseline justify-between gap-2 tabular-nums">
          <span>{show(value)}</span>
          <span className="text-mini text-muted-foreground">/ {show(total)}</span>
        </span>
      ) : null}
      <span
        role="img"
        aria-label={label ?? `${show(value)} of ${show(total)}`}
        className={cn("block h-1 overflow-hidden rounded-full bg-muted", figures && "mt-1")}
      >
        <span
          className={cn("block h-full rounded-full", over ? "bg-warning" : "bg-primary")}
          style={{ width: `${width}%` }}
        />
      </span>
    </span>
  );
}
