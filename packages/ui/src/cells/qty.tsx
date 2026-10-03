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
  FIGURE_SIZE,
  figureClasses,
  figureLayout,
  type FigureTone,
  type FigureWeight,
} from "./figure-style";

/**
 * A quantity and its unit.
 *
 * The unit is part of the value, not a label beside it — and it decides the
 * precision. `12.5 kg` and `12.500 kg` are different claims about how the
 * thing was measured, so precision comes from the unit and never from the
 * number.
 */
export function Qty({
  value,
  uom,
  sign = "auto",
  size = "default",
  align = "end",
  inline = false,
  empty,
  zeroLabel,
  tone,
  weight,
  className,
}: {
  /** Decimal string — quantities are `NUMERIC(20,4)`. */
  value: Decimal | number | string | null | undefined;
  uom?: string;
  /**
   * `always` writes `+` on a positive — for a movement or a count difference,
   * where "+4" and "4" are different facts (stock came in vs. stock on hand).
   * Zero never takes a sign. The minus is a true minus (U+2212), the width of
   * the plus, so a signed column stays aligned.
   */
  sign?: "auto" | "always";
  /** `display` is the page's headline figure — the closing balance on hand. */
  size?: keyof typeof FIGURE_SIZE;
  /** `end` (default) for a column (L-09); `start` for a figure under its label. */
  align?: "end" | "start";
  /** Flows inside a sentence ("short 3 pcs"); alignment does not apply. */
  inline?: boolean;
  /**
   * What a missing value says — "No rule", "Not counted". Defaults to the
   * empty dash; a word is better wherever the dash could be read as zero.
   */
  empty?: string;
  /** A word for zero — "None left", "Not counted yet" — where 0 is not the point. */
  zeroLabel?: string;
  /** What the figure means — `danger` for a negative on hand, `muted` for context. */
  tone?: FigureTone;
  weight?: FigureWeight;
  className?: string;
}) {
  const { formatQuantity } = useFormatters();
  const layout = figureLayout(inline, align);

  if (value === null || value === undefined) {
    return (
      <span
        className={cn(layout, "tabular-nums text-muted-foreground", FIGURE_SIZE[size], className)}
        data-cell="qty"
      >
        {empty ?? EMPTY}
      </span>
    );
  }

  const decValue = typeof value === "string" ? (value as Decimal) : (String(value) as Decimal);
  if (zeroLabel !== undefined && isZeroDecimal(decValue)) {
    return (
      <span
        className={cn(layout, "text-muted-foreground", FIGURE_SIZE[size], className)}
        data-cell="qty"
      >
        {zeroLabel}
      </span>
    );
  }
  const signed = sign === "always" && !isZeroDecimal(decValue);
  // Read off the string, never through a float.
  const prefix = signed ? (isNegativeDecimal(decValue) ? "\u2212" : "+") : "";
  const [number, unit] = splitUnit(formatQuantity(signed ? absDecimal(decValue) : decValue, uom));

  return (
    <span
      className={cn(layout, "tabular-nums", figureClasses({ size, tone, weight }), className)}
      data-cell="qty"
    >
      {prefix}
      {number}
      {unit ? (
        <span
          className={cn(
            "ml-1 text-muted-foreground",
            // Beside a headline figure the unit steps down, so the number
            // carries the weight rather than "pcs".
            (size === "lg" || size === "display") && "text-sm font-normal tracking-normal",
          )}
        >
          {unit}
        </span>
      ) : null}
    </span>
  );
}

/** The unit sits quieter than the figure; the figure is what is being compared. */
function splitUnit(formatted: string): [string, string | null] {
  const index = formatted.lastIndexOf(" ");
  if (index === -1) return [formatted, null];
  return [formatted.slice(0, index), formatted.slice(index + 1)];
}
