import type { FieldValues } from "react-hook-form";
import { DecimalField, type DecimalFieldProps } from "./decimal-field";

export type CurrencyFieldProps<TFieldValues extends FieldValues> = Omit<
  DecimalFieldProps<TFieldValues>,
  "prefix" | "suffix"
> & {
  /** ISO 4217 code, shown inside the field. Defaults to the company currency at the call site. */
  currency?: string;
};

/**
 * An amount of money, typed.
 *
 * A thin wrapper over `DecimalField`, and the thinness is deliberate: money
 * differs from any other exact decimal only in carrying a currency, and the
 * exactness rules are the same. See `DecimalField` for why the value is held
 * as a string and never converted — including the two faults this field used
 * to have, one of which meant it could not accept cents at all.
 *
 * Rounding is not done here. An amount is rounded once, on the server, to its
 * currency's decimals before posting; rounding again in the browser
 * produces a total that does not match the journal.
 */
export function CurrencyField<TFieldValues extends FieldValues>({
  currency,
  ...props
}: CurrencyFieldProps<TFieldValues>) {
  return <DecimalField prefix={currency} {...props} />;
}
