import type { Decimal } from "@ozwals/types";
import { EMPTY, useFormatters, cn } from "@ozwals/utils";
import {
  figureClasses,
  figureLayout,
  type FigureSize,
  type FigureTone,
  type FigureWeight,
} from "./figure-style";

/**
 * A percentage.
 *
 * `signed` is not cosmetic: `+1.4%` reads as a movement and `1.4%` reads as a
 * quantity, and they are different facts. A share is never signed; a change
 * always is.
 *
 * Sized, aligned and toned exactly as `Money` and `Qty` are, so a margin
 * shown as a page's headline figure, or inside a sentence, needs no
 * `className` of its own. Where only a string is accepted,
 * `useFormatters().formatPercent` writes the same text.
 */
export function Percent({
  value,
  decimals = 1,
  signed = false,
  size = "default",
  align = "end",
  inline = false,
  tone,
  weight,
  empty,
  className,
}: {
  /** Decimal string in percent units: `"1.4"` renders as `1.4%`. */
  value: Decimal | number | string | null | undefined;
  decimals?: number;
  signed?: boolean;
  size?: FigureSize;
  /** `end` (default) for a column (L-09); `start` for a figure under its label. */
  align?: "end" | "start";
  /** Flows inside a sentence ("2.5% above the order"); alignment does not apply. */
  inline?: boolean;
  tone?: FigureTone;
  weight?: FigureWeight;
  /** A word for a missing value instead of the dash. */
  empty?: string;
  className?: string;
}) {
  const { formatPercent } = useFormatters();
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
      >
        {empty ?? EMPTY}
      </span>
    );
  }

  const decValue = typeof value === "string" ? (value as Decimal) : (String(value) as Decimal);

  return (
    <span
      className={cn(layout, "tabular-nums", figureClasses({ size, tone, weight }), className)}
      data-cell="percent"
    >
      {formatPercent(decValue, { decimals, signed })}
    </span>
  );
}
