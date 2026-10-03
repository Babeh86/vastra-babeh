import type { FieldValues } from "react-hook-form";
import { NumberField, type NumberFieldProps } from "./number-field";

/**
 * A percentage field.
 *
 * A thin wrapper over `NumberField`, and the thinness is the point: the two
 * differ only in what the number *means* — the suffix, the bounds, and the
 * precision.
 *
 * The bounds are why this is not left to each call site. A discount of 120%
 * and a discount of -5% are both typos that a plain number field accepts, and
 * both reach the totals before anybody notices. `min`/`max` default to 0 and
 * 100 and a call site has to say so to widen them.
 */
export function PercentField<TFieldValues extends FieldValues>({
  min = 0,
  max = 100,
  step = 0.5,
  ...props
}: NumberFieldProps<TFieldValues>) {
  return <NumberField min={min} max={max} step={step} suffix="%" {...props} />;
}
