import { CaretDown, CaretUp } from "@phosphor-icons/react";
import { type Decimal, DECIMAL_ZERO } from "@ozwals/types";
import {
  EMPTY,
  useFormatters,
  cn,
  absDecimal,
  isNegativeDecimal,
  isZeroDecimal,
} from "@ozwals/utils";
import { FIGURE_WEIGHT, type FigureWeight } from "./figure-style";

/**
 * A signed variance — produced against planned, actual against budget,
 * counted against system.
 *
 * The direction that counts as good is not a property of the number. Scrap
 * going up is bad; production going up is good; a stock count differing
 * either way is worth looking at. So the caller says which direction is
 * favourable, and `neutral` is a real answer rather than a missing one.
 */
export function Delta({
  value,
  uom,
  favourable = "up",
  weight,
  className,
}: {
  /** Decimal string; the sign carries the direction. */
  value: Decimal | number | string | null | undefined;
  uom?: string;
  /** Which direction is good news. `neutral` colours nothing. */
  favourable?: "up" | "down" | "neutral";
  /** `semibold` on a subtotal row, matching the figures beside it. */
  weight?: FigureWeight;
  className?: string;
}) {
  const { formatQuantity } = useFormatters();
  const heft = weight ? FIGURE_WEIGHT[weight] : undefined;

  if (value === null || value === undefined) {
    return (
      <span className={cn("block text-right tabular-nums text-muted-foreground", className)}>
        {EMPTY}
      </span>
    );
  }

  const decValue = typeof value === "string" ? (value as Decimal) : (String(value) as Decimal);

  if (isZeroDecimal(decValue)) {
    return (
      <span
        className={cn("block text-right tabular-nums text-muted-foreground", heft, className)}
        data-cell="delta"
      >
        {formatQuantity(DECIMAL_ZERO, uom)}
      </span>
    );
  }

  // Zero was handled above, so "not negative" is "up" — decided from the
  // string's sign rather than by comparing a float.
  const up = !isNegativeDecimal(decValue);
  const good = favourable === "neutral" ? null : up === (favourable === "up");
  const Icon = up ? CaretUp : CaretDown;

  return (
    <span
      className={cn(
        "flex items-center justify-end gap-1 tabular-nums",
        good === true && "text-success-on-tint",
        good === false && "text-danger-on-tint",
        heft,
        className,
      )}
      data-cell="delta"
    >
      <Icon className="size-3 shrink-0" weight="fill" aria-hidden />
      {/* The sign is written as well as drawn: an arrow alone is colour and
          shape carrying meaning. */}
      {up ? "+" : "−"}
      {formatQuantity(absDecimal(decValue), uom)}
    </span>
  );
}
