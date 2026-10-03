import type { ReactNode } from "react";
import { Money } from "../cells/money";
import { Text } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * The roll-up at the foot of a document (`C-TotalsPanel`).
 *
 * Rows arrive as a **descriptor**, in order. The system does not know that tax
 * follows the discount, or that rounding exists at all — a product supplies the
 * rows its business has, which is the only way one panel serves a quotation, a
 * POS receipt and an invoice.
 *
 * It **displays** figures; it does not derive them (`L-13.1`). Where a value is
 * a client-side preview while the reader edits, `preview` marks it so, because
 * silently swapping a number in front of someone who was reading it is how
 * quiet arithmetic bugs survive for years.
 */

import type { Decimal } from "@ozwals/types";

export type TotalRow = {
  id: string;
  label: string;
  value: Decimal | number | string;
  /** A deduction — drawn negative rather than labelled "less". */
  negative?: boolean;
  /** The final figure. Exactly one row should carry it. */
  emphasis?: boolean;
  /** A rule above this row, where a group ends. */
  divider?: boolean;
  /** This value is a client-side preview, not the figure of record. */
  preview?: boolean;
  /** A second currency underneath. */
  secondary?: { value: Decimal | number | string; currency: string };
};

export function TotalsPanel({
  rows,
  currency,
  previewLabel,
  width = "compact",
  footnote,
  className,
}: {
  rows: TotalRow[];
  currency?: string;
  /** Announced beside a previewed figure — "not yet confirmed". */
  previewLabel?: string;
  /**
   * `compact` (default) sits at the foot of a document, right-aligned under
   * the amounts column. `fill` takes the width it is given — in a rail panel,
   * where the rail is already the narrow column.
   */
  width?: "compact" | "fill";
  /**
   * One quiet line under the figures — how a preview was computed, what the
   * credit check counted. Not a second place for totals.
   */
  footnote?: ReactNode;
  className?: string;
}) {
  return (
    <dl
      className={cn("w-full space-y-1.5", width === "compact" && "ml-auto max-w-sm", className)}
      data-component="totals-panel"
    >
      {rows.map((row) => (
        <div
          key={row.id}
          data-total={row.id}
          className={cn(
            "flex items-baseline justify-between gap-4",
            row.divider && "border-t border-border pt-1.5",
            row.emphasis && "border-t border-border pt-2 text-base font-semibold",
          )}
        >
          <dt className={cn("min-w-0", !row.emphasis && "text-sm text-muted-foreground")}>
            {row.label}
            {row.preview ? (
              <span className="ml-1.5 text-mini font-normal text-muted-foreground">
                {previewLabel}
              </span>
            ) : null}
          </dt>
          {/* The figure keeps its width; a long label wraps instead. */}
          <dd className={cn("shrink-0", row.preview && "opacity-70")}>
            <Money
              value={
                row.value != null
                  ? row.negative
                    ? (`-${String(row.value).replace(/^-/, "")}` as Decimal)
                    : (String(row.value) as Decimal)
                  : null
              }
              currency={currency}
              zero="zero"
              secondary={
                row.secondary
                  ? {
                      value: String(row.secondary.value) as Decimal,
                      currency: row.secondary.currency,
                    }
                  : undefined
              }
            />
          </dd>
        </div>
      ))}
      {footnote ? (
        <Text as="p" className="pt-1 text-xs leading-5 text-muted-foreground">
          {footnote}
        </Text>
      ) : null}
    </dl>
  );
}

/** Shown where a document has no lines yet, so the panel is not an empty frame. */
export function TotalsPlaceholder({ label }: { label: string }) {
  return <Text className="text-sm text-muted-foreground">{label}</Text>;
}
