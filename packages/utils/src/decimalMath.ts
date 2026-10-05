import { isDecimal, type Decimal } from "@ozwals/types";

/**
 * Exact decimal arithmetic for **on-screen previews**.
 *
 * `decimalOps.ts` answers sign and magnitude questions without arithmetic.
 * Some screens need a little more: a journal has to say whether the lines
 * being typed balance, a payment form has to say whether the amount typed is
 * less than, equal to, or more than what is left to pay, and a count screen
 * has to pick a sentence from whether a difference is a gain or a loss. Every
 * one of those used to reach for `Number(value)` — which is wrong for money
 * (`0.1 + 0.2 !== 0.3`) and wrong for rupiah totals past
 * `Number.MAX_SAFE_INTEGER`.
 *
 * So the values are read as scaled integers with `BigInt`: exact, without a
 * dependency, and without division. The scale is the widest fraction among the
 * inputs, never less than 4 — the `NUMERIC(20,4)` the database and
 * `internal/platform/money` use — so a unit price carried to six places is not
 * rounded on its way through.
 *
 * **This is not the authority.** Whatever the server computes is the figure of
 * record (L-13), and the server rejects an unbalanced journal whatever the
 * screen said. These exist so that nobody has to press a button to hear bad
 * news, and so that a sentence is chosen from the same number the screen shows.
 */

const MIN_SCALE = 4;

type Scaled = { units: bigint; scale: number };

function scaleOf(text: string): number {
  const point = text.indexOf(".");
  return point === -1 ? 0 : text.length - point - 1;
}

/** Reads decimal text as an integer at `scale`. Blank is zero; malformed is null. */
function toUnits(text: string, scale: number): bigint | null {
  const trimmed = text.trim();
  if (trimmed === "") return 0n;
  if (!isDecimal(trimmed)) return null;

  const negative = trimmed.startsWith("-");
  const body = negative || trimmed.startsWith("+") ? trimmed.slice(1) : trimmed;
  const [whole = "0", fraction = ""] = body.split(".");
  if (fraction.length > scale) return null;

  const units = BigInt((whole || "0") + fraction.padEnd(scale, "0"));
  return negative ? -units : units;
}

function fromUnits(units: bigint, scale: number): Decimal {
  const negative = units < 0n;
  const abs = negative ? -units : units;
  if (scale === 0) return `${negative ? "-" : ""}${abs}` as Decimal;

  const factor = 10n ** BigInt(scale);
  const whole = abs / factor;
  const fraction = (abs % factor).toString().padStart(scale, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}` as Decimal;
}

/** Reads every value at one shared scale, or null when any is malformed. */
function readAll(values: readonly string[]): Scaled[] | null {
  const scale = values.reduce((widest, v) => Math.max(widest, scaleOf(v.trim())), MIN_SCALE);
  const out: Scaled[] = [];
  for (const value of values) {
    const units = toUnits(value, scale);
    if (units === null) return null;
    out.push({ units, scale });
  }
  return out;
}

/**
 * Adds decimal text. Returns null when any value is malformed — the screen
 * says "cannot be totalled yet", never a wrong figure. Blank counts as zero,
 * because a line still being typed is not an error.
 */
export function sumDecimals(values: readonly string[]): Decimal | null {
  const read = readAll(values);
  if (read === null) return null;
  const scale = read[0]?.scale ?? MIN_SCALE;
  return fromUnits(
    read.reduce((total, v) => total + v.units, 0n),
    scale,
  );
}

/** `a − b`, exactly. Null when either is malformed. */
export function subtractDecimal(a: string, b: string): Decimal | null {
  const read = readAll([a, b]);
  if (read === null) return null;
  const [left, right] = read as [Scaled, Scaled];
  return fromUnits(left.units - right.units, left.scale);
}

/** Σ debits − Σ credits. Zero means balanced. */
export function differenceOf(
  debits: readonly string[],
  credits: readonly string[],
): Decimal | null {
  const debit = sumDecimals(debits);
  const credit = sumDecimals(credits);
  if (debit === null || credit === null) return null;
  return subtractDecimal(debit, credit);
}

/**
 * `-1`, `0` or `1` as `a` is less than, equal to, or greater than `b` —
 * `"1.50"` and `"1.5"` compare equal. Null when either is malformed, so a
 * half-typed amount chooses no sentence rather than the wrong one.
 */
export function compareDecimal(a: string, b: string): -1 | 0 | 1 | null {
  const read = readAll([a, b]);
  if (read === null) return null;
  const [left, right] = read as [Scaled, Scaled];
  if (left.units === right.units) return 0;
  return left.units < right.units ? -1 : 1;
}

/**
 * The mean of decimal text, exactly, rounded half away from zero at the
 * widest scale among the inputs (never less than 4). Null when any value is
 * malformed or there are none — "no average" is not zero.
 *
 * For a client-side roll-up a reader just asked for (a report grouped by
 * branch); a figure of record still comes from the server (L-13).
 */
export function averageDecimals(values: readonly string[]): Decimal | null {
  if (values.length === 0) return null;
  const read = readAll(values);
  if (read === null) return null;
  const scale = read[0]?.scale ?? MIN_SCALE;
  const total = read.reduce((sum, v) => sum + v.units, 0n);
  const count = BigInt(values.length);
  const negative = total < 0n;
  const abs = negative ? -total : total;
  const rounded = (abs * 2n + count) / (count * 2n);
  return fromUnits(negative ? -rounded : rounded, scale);
}

/** The smallest / largest of decimal text by value. Null when empty or malformed. */
export function minDecimal(values: readonly string[]): Decimal | null {
  return extremeOf(values, -1);
}

export function maxDecimal(values: readonly string[]): Decimal | null {
  return extremeOf(values, 1);
}

function extremeOf(values: readonly string[], direction: -1 | 1): Decimal | null {
  if (values.length === 0) return null;
  const read = readAll(values);
  if (read === null) return null;
  let best = 0;
  read.forEach((entry, index) => {
    const current = read[best] as Scaled;
    if (direction === 1 ? entry.units > current.units : entry.units < current.units) best = index;
  });
  return values[best]?.trim() as Decimal;
}

/**
 * `a × b`, exactly — a line's quantity times its price for an on-screen
 * preview. The result carries the sum of both scales, so nothing is rounded;
 * round once, where the figure is stated, with `roundDecimal`. Null when
 * either is malformed.
 */
export function multiplyDecimal(a: string, b: string): Decimal | null {
  const left = a.trim();
  const right = b.trim();
  const leftScale = scaleOf(left);
  const rightScale = scaleOf(right);
  const l = toUnits(left, leftScale);
  const r = toUnits(right, rightScale);
  if (l === null || r === null) return null;
  return fromUnits(l * r, leftScale + rightScale);
}

/**
 * Rounds to `places` decimals, half away from zero — rupiah to the whole
 * rupiah, a rate to four places. Null when malformed.
 */
export function roundDecimal(value: string, places: number): Decimal | null {
  const text = value.trim();
  const scale = scaleOf(text);
  const units = toUnits(text, scale);
  if (units === null) return null;
  if (scale <= places) return fromUnits(units * 10n ** BigInt(places - scale), places);
  const factor = 10n ** BigInt(scale - places);
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const rounded = (abs * 2n + factor) / (factor * 2n);
  return fromUnits(negative ? -rounded : rounded, places);
}

/**
 * `amount × percent / 100`, rounded to four places half away from zero — a
 * tax or discount preview, rounded once per line like the server's
 * `money.MulPercent`. Null when malformed.
 */
export function percentOfDecimal(amount: string, percent: string): Decimal | null {
  const product = multiplyDecimal(amount, percent);
  const hundredth = product === null ? null : multiplyDecimal(product, "0.01");
  return hundredth === null ? null : roundDecimal(hundredth, 4);
}

/**
 * `a ÷ b`, rounded to `places` decimals half away from zero — a moving-average
 * price on the mock "server". Null when malformed or when `b` is zero.
 */
export function divideDecimal(a: string, b: string, places = 4): Decimal | null {
  const left = a.trim();
  const right = b.trim();
  const scale = Math.max(scaleOf(left), scaleOf(right));
  const l = toUnits(left, scale);
  const r = toUnits(right, scale);
  if (l === null || r === null || r === 0n) return null;
  // (l / r) × 10^places, with one extra digit for rounding.
  const negative = l < 0n !== r < 0n;
  const num = (l < 0n ? -l : l) * 10n ** BigInt(places + 1);
  const den = r < 0n ? -r : r;
  const raw = num / den;
  const rounded = (raw + 5n) / 10n;
  return fromUnits(negative ? -rounded : rounded, places);
}
