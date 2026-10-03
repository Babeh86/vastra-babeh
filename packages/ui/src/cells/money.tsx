import type { Decimal } from "@ozwals/types";
import {
  EMPTY,
  useFormatters,
  cn,
  absDecimal,
  isNegativeDecimal,
  isZeroDecimal,
} from "@ozwals/utils";
import {
  figureClasses,
  figureLayout,
  type FigureSize,
  type FigureTone,
  type FigureWeight,
} from "./figure-style";

/**
 * An amount, formatted the one way amounts are formatted.
 *
 * The reason this is a component rather than a call to `formatCurrency` is
 * the decisions around the number, not the number itself: right alignment,
 * tabular figures, what zero looks like, what a negative looks like. Where
 * only a string is accepted, `formatMoney` from `@ozwals/utils` writes the
 * same text.
 */
/**
 * How large the figure sits. `default` is a table cell or a line of text.
 * `lg` is a figure worth a second look — a subtotal, a balance in a rail.
 * `display` is **the** figure of a page: what is left to pay, a closing
 * balance. One per screen; it is calm (semibold, tight tracking) rather than
 * loud, and never coloured unless it is negative and the caller asked for it.
 */
export type MoneySize = FigureSize;

/**
 * The line a financial statement draws at a figure: `subtotal` a single rule
 * above it (the sum of what is above), `result` a double rule under it (the
 * bottom line). The convention of an accountant's working paper — the level
 * of a figure is read from its rule, not from a colour.
 */
export type MoneyRule = "subtotal" | "result";

const RULE_CLASS: Record<MoneyRule, string> = {
  subtotal: "border-t border-foreground/40 pt-0.5",
  result: "border-b-[3px] border-double border-foreground/60 pb-0.5",
};

export type MoneyProps = {
  /**
   * A decimal string, never a `number`. `NUMERIC(20,4)` sent as a
   * JSON number is already rounded before it reaches this component.
   */
  value: Decimal | number | string | null | undefined;
  /** Overrides the company currency — for a document in a foreign one. */
  currency?: string;
  /**
   * `zero` shows `$0.00`. Use it where zero is a fact worth stating — a
   * totals panel, a paid-in-full balance. The default renders the empty
   * value, because in a column of figures a row of noughts is noise.
   */
  zero?: "empty" | "zero";
  /**
   * A word for zero instead of the dash — "No charge", "Paid in full" —
   * where the dash could be read as "not known yet". Wins over `zero`.
   */
  zeroLabel?: string;
  /** A word for a missing value — "Not priced" — instead of the dash. */
  empty?: string;
  /**
   * How a negative is written. `sign` (default) is `-Rp 1.500`.
   * `parentheses` is the accounting convention — `(Rp 1.500)` — for financial
   * statements and ledgers, where a column of minus signs is easy to miss and
   * brackets are what an accountant reads.
   */
  negative?: "sign" | "parentheses";
  /** Draws attention when negative. Off by default: most negatives are ordinary. */
  emphasiseNegative?: boolean;
  /** A second amount underneath, for a document in another currency. */
  secondary?: { value: Decimal | number | string; currency: string };
  size?: MoneySize;
  /**
   * `end` (default) right-aligns, as every figure in a column must (L-09).
   * `start` is for a figure standing on its own — a page's headline amount
   * under its label.
   */
  align?: "end" | "start";
  /**
   * Flows inside a sentence ("of Rp 12.000.000 incl. VAT") instead of taking
   * its own line. Alignment does not apply.
   */
  inline?: boolean;
  /** What the figure means (`muted` context, `danger` wrong…). See `FigureTone`. */
  tone?: FigureTone;
  weight?: FigureWeight;
  /** A statement's subtotal or result rule. Semibold unless `weight` says otherwise. */
  rule?: MoneyRule;
  className?: string;
};

export function Money({
  value,
  currency,
  zero = "empty",
  zeroLabel,
  empty,
  negative: negativeStyle = "sign",
  emphasiseNegative = false,
  secondary,
  size = "default",
  align = "end",
  inline = false,
  tone,
  weight,
  rule,
  className,
}: MoneyProps) {
  const { formatCurrency } = useFormatters();
  const layout = figureLayout(inline, align);

  if (value === null || value === undefined) {
    return (
      <span
        className={cn(
          layout,
          "tabular-nums text-muted-foreground",
          figureClasses({ size }),
          className,
        )}
        data-cell="money"
      >
        {empty ?? EMPTY}
      </span>
    );
  }

  const decValue = typeof value === "string" ? (value as Decimal) : (String(value) as Decimal);

  // Sign and zero are read off the string: `"0.00"` is zero and `"-1.5"` is
  // negative without either going through a float.
  const isZero = isZeroDecimal(decValue);
  const blank = isZero && (zeroLabel !== undefined || zero === "empty");
  const negative = isNegativeDecimal(decValue);
  const formatted =
    negative && negativeStyle === "parentheses"
      ? `(${formatCurrency(absDecimal(decValue), currency)})`
      : formatCurrency(decValue, currency);
  const text = blank ? (zeroLabel ?? EMPTY) : formatted;
  const ruled = rule && !blank;
  const figure = cn(
    "tabular-nums",
    figureClasses({ size, tone, weight: weight ?? (rule ? "semibold" : undefined) }),
    blank && "text-muted-foreground",
    negative && emphasiseNegative && "text-danger-on-tint",
  );

  const secondaryLine = secondary ? (
    <span className="block text-xs font-normal tracking-normal text-muted-foreground">
      {formatCurrency(secondary.value, secondary.currency)}
    </span>
  ) : null;

  if (ruled) {
    // The rule belongs to the figure, not the cell: it is as wide as the
    // amount, so the figure itself sits inline-block inside the aligned span.
    return (
      <span className={cn(layout, className)} data-cell="money" data-rule={rule}>
        <span className={cn("inline-block whitespace-nowrap", figure, RULE_CLASS[rule])}>
          {text}
        </span>
        {secondaryLine}
      </span>
    );
  }

  return (
    <span className={cn(layout, figure, className)} data-cell="money">
      {text}
      {secondaryLine}
    </span>
  );
}
