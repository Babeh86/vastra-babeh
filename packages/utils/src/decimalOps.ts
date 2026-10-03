import { type Decimal, isDecimal } from "@ozwals/types";

/**
 * The handful of decimal operations the display layer actually needs,
 * done on the string.
 *
 * None of these is arithmetic. They are sign and magnitude questions — "is
 * this negative", "show it without its sign" — which a cell has to answer to
 * decide colour and alignment. Doing them by converting to `number` first
 * would reintroduce exactly the precision loss `Decimal` exists to prevent,
 * for no benefit: reading a leading `-` needs no float.
 *
 * Real arithmetic on money stays on the server. The exact preview arithmetic a screen needs while someone types —
 * sums, differences, comparisons — is in `decimalMath.ts`; never `+` or
 * `Number()` on these values.
 */

/**
 * True for `"-1.5"`, false for `"0"`, `"0.00"`, `"-0.00"` and `"1.5"`.
 *
 * Negative zero is not negative: a difference that nets to `"-0.0000"` is a
 * count that matches, and colouring it as a loss is a false alarm.
 */
export function isNegativeDecimal(value: Decimal): boolean {
  return value.startsWith("-") && !isZeroDecimal(value);
}

/** True for `"1.5"`, false for zero at any scale and for any negative. */
export function isPositiveDecimal(value: Decimal): boolean {
  return !value.startsWith("-") && !isZeroDecimal(value);
}

/**
 * True when the value is zero at any scale: `"0"`, `"0.00"`, `"-0.0"`.
 *
 * Written as a digit scan rather than `Number(value) === 0` so that a value
 * too large for a double still answers correctly.
 */
export function isZeroDecimal(value: Decimal): boolean {
  for (const ch of value) {
    if (ch >= "1" && ch <= "9") return false;
  }
  return true;
}

/** Magnitude, sign dropped. `"-1.5"` → `"1.5"`; `"-0.00"` → `"0.00"`. */
export function absDecimal(value: Decimal): Decimal {
  return (isNegativeDecimal(value) ? value.slice(1) : value) as Decimal;
}

/**
 * Moves the decimal point left by `places`, exactly.
 *
 * Used to turn a percentage into the fraction `Intl.NumberFormat`'s
 * `style: "percent"` expects: `"1.4"` → `"0.014"`. The obvious
 * implementation is `value / 100`, and that is a float division — on a rate
 * carried to six decimals it is the difference between a figure that
 * reconciles and one that is off by a cent per line.
 */
export function shiftPointLeft(value: Decimal, places: number): Decimal {
  if (places <= 0) return value;

  const negative = isNegativeDecimal(value);
  const unsigned = negative ? value.slice(1) : value;
  const [intPart, fracPart = ""] = unsigned.split(".");

  const digits = intPart + fracPart;
  // Where the point sits now, counted from the left of `digits`.
  const pointAt = intPart.length - places;

  let shifted: string;
  if (pointAt <= 0) {
    shifted = `0.${"0".repeat(-pointAt)}${digits}`;
  } else {
    shifted = `${digits.slice(0, pointAt)}.${digits.slice(pointAt)}`;
  }

  // `"1.4"` shifted by 2 gives `"0.014"`; `"140"` gives `"1.40"` — keep the
  // trailing zeros, they are the caller's declared scale, not noise.
  if (shifted.endsWith(".")) shifted = shifted.slice(0, -1);

  return (negative ? `-${shifted}` : shifted) as Decimal;
}

/**
 * Reads a value that may already be a `Decimal` or may be a raw string from
 * an un-migrated call site, and fails loudly on anything else.
 *
 * The loud failure is the point. A malformed amount that renders as `NaN`
 * ships; one that throws where it is parsed does not.
 */
export function assertDecimal(value: unknown, context: string): Decimal {
  if (!isDecimal(value)) {
    throw new TypeError(
      `${context}: nilai desimal tidak sah (${JSON.stringify(value)}). ` +
        `Uang, harga satuan dan kuantitas memakai string desimal, bukan number.`,
    );
  }
  return value;
}

/**
 * Hands a `Decimal` to `Intl.NumberFormat`.
 *
 * `Intl` types its string overload as `` `${number}` ``, a template-literal
 * type that a branded string cannot satisfy structurally — even though every
 * `Decimal` is by construction a valid numeric literal, since `isDecimal`
 * enforces the shape and rejects exactly the forms `Intl` would choke on
 * (empty, `"1e3"`, `"NaN"`, `"Infinity"`).
 *
 * So there is one cast, and it lives here rather than at each of the three
 * formatter call sites. Runtime behaviour is what matters and it is exact:
 * `Intl` formats the digits of the string it is given.
 */
export function toIntlValue(value: Decimal): Intl.StringNumericLiteral {
  return value as Intl.StringNumericLiteral;
}
