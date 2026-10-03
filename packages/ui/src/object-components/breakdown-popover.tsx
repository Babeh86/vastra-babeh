import type { ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../popover";
import { reconciles } from "./breakdown.reconcile";
import { Money } from "../cells/money";
import { Caption } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * Where a number came from (`C-BreakdownPopover`).
 *
 * Every ERP has one screen where someone asks "why is it that number?" and the
 * only answer is a spreadsheet, a phone call, or a support ticket. A total is
 * the end of an argument the reader did not see: a subtotal, a discount applied
 * at two levels, a tax on the wrong base, a rounding difference of three
 * rupiah. The figure is right and it still looks wrong.
 *
 * So the arithmetic travels with the figure. Steps come from the **product** as
 * a descriptor — the system has no idea that tax follows discount, or that
 * rounding exists — and the component only knows how to lay out an operator, a
 * label and an amount, and how to mark the one that is the result.
 *
 * It **explains** a number; it never derives one (`L-13.1`). If the steps do
 * not add up to the value, that is a bug in the product's mapper and the panel
 * says so rather than papering over it.
 */

import type { Decimal } from "@ozwals/types";

export type BreakdownStep = {
  id: string;
  label: string;
  value: Decimal | number | string;
  /** How this step joins the one above it. The result row carries none. */
  operator?: "+" | "−" | "×" | "=";
  /** A note under the label — the rate, the base, where the rule came from. */
  hint?: string;
  /** The figure this whole breakdown explains. Exactly one row. */
  result?: boolean;
};

export function BreakdownPopover({
  steps,
  title,
  children,
  currency,
  /** Said when the steps do not reconcile with the result. */
  mismatchLabel,
  className,
}: {
  steps: BreakdownStep[];
  title: string;
  /** The figure itself — this wraps it and makes it the trigger. */
  children: ReactNode;
  currency?: string;
  mismatchLabel?: string;
  className?: string;
}) {
  // The check is arithmetic on money, so it lives in a named module rather
  // than in this file (`L-13.3`).
  const balanced = reconciles(steps);

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "rounded-[var(--radius-button)] underline decoration-dotted decoration-from-font underline-offset-4 outline-none",
          "hover:decoration-solid focus-visible:ring-2 focus-visible:ring-primary/35",
          className,
        )}
        aria-label={title}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end">
        <Caption as="p" className="mb-2 block text-muted-foreground">
          {title}
        </Caption>
        <dl className="space-y-1.5" data-component="breakdown">
          {steps.map((step) => (
            <div
              key={step.id}
              data-step={step.id}
              className={cn(
                "flex items-baseline justify-between gap-4 text-sm",
                step.result && "border-t border-border pt-1.5 font-semibold",
              )}
            >
              <dt className="min-w-0">
                <span className="inline-flex items-baseline gap-1.5">
                  {/* The operator is a column of its own so the labels line up
                      down the left, the way an invoice does on paper. */}
                  <span aria-hidden className="w-2 shrink-0 text-right text-muted-foreground">
                    {step.operator ?? ""}
                  </span>
                  <span className={cn(!step.result && "text-muted-foreground")}>{step.label}</span>
                </span>
                {step.hint ? (
                  <span className="ml-3.5 block text-mini text-muted-foreground">{step.hint}</span>
                ) : null}
              </dt>
              <dd className="numeric">
                <Money
                  value={
                    step.value != null
                      ? step.operator === "−"
                        ? (`-${String(step.value).replace(/^-/, "")}` as Decimal)
                        : (String(step.value) as Decimal)
                      : null
                  }
                  currency={currency}
                  zero="zero"
                />
              </dd>
            </div>
          ))}
        </dl>
        {!balanced && mismatchLabel ? (
          <p className="mt-2 border-t border-border pt-2 text-mini text-danger-on-tint">
            {mismatchLabel}
          </p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
