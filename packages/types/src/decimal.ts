/**
 * A fixed-point decimal, carried as a string.
 *
 * WHY A STRING, AND WHY THIS MATTERS MORE THAN IT LOOKS
 * --------------------------------------------------------------------------
 * The backend stores money as `NUMERIC(20,4)`, unit price as `NUMERIC(20,6)`
 * and quantity as `NUMERIC(20,4)`, and `float64` is banned anywhere in
 * the money domain. That ban leaks the moment the number crosses the
 * API as a JSON `number`, because JavaScript has no other numeric type than
 * IEEE-754 double:
 *
 *   Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
 *     .format("12345678901234567.89")  // → $12,345,678,901,234,567.89
 *     .format( 12345678901234567.89 )  // → $12,345,678,901,234,568.00
 *
 * The second line is not a formatting quirk; the digits were already gone
 * before `format` was called. An ERP that reports that figure has reported a
 * number nobody entered. So decimals travel as strings end to end, and the
 * display layer formats the string directly — `Intl.NumberFormat.format`
 * accepts one and formats it exactly.
 *
 * WHAT THIS TYPE DOES AND DOES NOT GIVE YOU
 * --------------------------------------------------------------------------
 * It is a branded string, so a plain `number` cannot be passed where a
 * `Decimal` is expected and the mistake is a compile error rather than a
 * rounding difference discovered in a trial balance. It is deliberately NOT
 * an arithmetic type: `+`, `-`, `*` and `/` on these values are wrong, and
 * TypeScript will refuse them. Arithmetic on money belongs on the server.
 * Where the UI genuinely must
 * compute — a client-side line total while typing — use a decimal library,
 * never the JavaScript operators.
 */
declare const decimalBrand: unique symbol;

export type Decimal = string & { readonly [decimalBrand]: "Decimal" };

/** Canonical shape of a decimal literal: optional sign, digits, optional fraction. */
const DECIMAL_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;

/**
 * True when `value` is a well-formed decimal literal.
 *
 * Rejects the forms that look harmless and are not: `""`, `"1."`, `".5"`,
 * `"1e3"`, `"+1"`, `"01"`, `"NaN"`, `"Infinity"`. Exponent notation is
 * rejected on purpose — it is how a value silently becomes a float again.
 */
export function isDecimal(value: unknown): value is Decimal {
  return typeof value === "string" && DECIMAL_PATTERN.test(value);
}

/**
 * Narrows a string coming from the API into a `Decimal`.
 *
 * Throws on a malformed value rather than passing it through, because a
 * malformed amount rendered as `NaN` in a table is a bug that gets shipped,
 * while a throw at the parse boundary is one that gets fixed. Use it in the
 * mapper that reads the API response, not deep inside a component.
 */
export function toDecimal(value: string): Decimal {
  if (!isDecimal(value)) {
    throw new TypeError(
      `Bukan decimal yang sah: ${JSON.stringify(value)}. ` +
        `Uang, harga satuan dan kuantitas dikirim sebagai string desimal; ` +
        `notasi eksponen dan string kosong ditolak di batas parsing.`,
    );
  }
  return value;
}

/**
 * Builds a `Decimal` from a literal known at author time — seed data, a
 * fixture, a design-system example.
 *
 * Same validation as `toDecimal`; the separate name is so a code search for
 * `toDecimal` finds exactly the API parse boundaries and nothing else.
 */
export function decimal(literal: string): Decimal {
  return toDecimal(literal);
}

/** Zero, with no opinion about scale. */
export const DECIMAL_ZERO = "0" as Decimal;
