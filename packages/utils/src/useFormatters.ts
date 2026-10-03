/**
 * SUMBER LOCALE — BACA SEBELUM MENGUBAH
 * --------------------------------------------------------------------------
 * Paket ini dipakai setiap app, sementara preferensi pengguna dan
 * konfigurasi tenant tinggal di app. Sebuah paket tidak boleh mengimpor dari sebuah app,
 * jadi arah ketergantungannya dibalik: shell **mendorong** nilainya ke sini
 * lewat `setFormatterConfig`, dan hook di bawah membacanya.
 *
 * `numberLocale` terpisah dari `locale` karena preset format angka boleh
 * memaksa notasi tertentu (titik/koma) tanpa ikut mengubah bahasa tanggal.
 * Bila tidak diisi, ia mengikuti `locale`.
 */
import { useSyncExternalStore } from "react";
import type { Decimal } from "@ozwals/types";
import { absDecimal, isNegativeDecimal, shiftPointLeft, toIntlValue } from "./decimalOps";

export type FormattersConfig = {
  /** BCP-47 locale tag, e.g. "en-US". */
  locale: string;
  /** BCP-47 tag untuk angka bila presetnya memaksa notasi lain. Default: `locale`. */
  numberLocale?: string;
  /** IANA timezone, e.g. "Asia/Jakarta". Used only for `formatDateTime`. */
  timeZone: string;
  /** ISO 4217 currency code, e.g. "USD". */
  currency: string;
};

let formatterConfig: FormattersConfig = { locale: "en-US", timeZone: "UTC", currency: "USD" };
const formatterListeners = new Set<() => void>();

/**
 * Dipanggil shell setiap kali preferensi berubah. Aman dipanggil berulang:
 * nilai yang sama tidak memicu render.
 */
export function setFormatterConfig(next: Partial<FormattersConfig>): void {
  const merged = { ...formatterConfig, ...next };
  const same =
    merged.locale === formatterConfig.locale &&
    merged.numberLocale === formatterConfig.numberLocale &&
    merged.timeZone === formatterConfig.timeZone &&
    merged.currency === formatterConfig.currency;
  if (same) return;
  formatterConfig = merged;
  for (const listener of formatterListeners) listener();
}

export function getFormatterConfig(): FormattersConfig {
  return formatterConfig;
}

function subscribeFormatterConfig(listener: () => void): () => void {
  formatterListeners.add(listener);
  return () => {
    formatterListeners.delete(listener);
  };
}

// Namanya diawali `use` karena memang sebuah hook sejak berlangganan
// perubahan konfigurasi; nama lamanya membuat ESLint benar-benar menolak.
export function useFormatterConfig(): FormattersConfig {
  // `useSyncExternalStore` dan bukan modul-level read: tanpa langganan, layar
  // yang sudah ter-render tidak ikut berubah ketika mata uang atau bahasa
  // diganti di layar Setelan.
  return useSyncExternalStore(subscribeFormatterConfig, getFormatterConfig, getFormatterConfig);
}

/**
 * What a missing value looks like, everywhere.
 *
 * An em dash rather than a blank, so "there is no value" and "this has not
 * loaded yet" never look the same.
 */
export const EMPTY = "—";

const WORK_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A work date — the day itself, with no time and no timezone.
 *
 * Due dates, planned dates and validity periods are plain calendar dates: 15
 * October is 15 October in Jakarta and in Lisbon alike. `new Date("2026-10-15")`
 * parses as **UTC midnight**, and formatting that in a browser west of UTC
 * renders 14 October — an off-by-one that quietly moves every due date in the
 * system. So a work date is rebuilt from its own year/month/day in local time,
 * where it can only ever format back as the day that was written.
 *
 * Anything already a `Date` is passed through: it is an instant, and shifting
 * it here would be the same mistake in the other direction.
 */
export function parseWorkDate(value: string | Date | number): Date {
  if (typeof value !== "string") return new Date(value);
  if (!WORK_DATE.test(value)) return new Date(value);
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * The same instant, rebuilt so its local fields read as the wall clock in
 * `timeZone`.
 *
 * `Intl` is the only part of the platform that knows a zone's offset on a
 * given date, DST included, so the offset is read from it rather than
 * assumed.
 */
export function toZonedTime(instant: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);

  const field = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");

  return new Date(
    field("year"),
    field("month") - 1,
    field("day"),
    // `Intl` renders midnight as hour 24 in the `hour12: false` cycle.
    field("hour") % 24,
    field("minute"),
    field("second"),
  );
}

type DateLength = "short" | "long";

function dateFormatOptions(length: DateLength): Intl.DateTimeFormatOptions {
  return length === "short"
    ? { day: "2-digit", month: "short", year: "numeric" }
    : { day: "2-digit", month: "long", year: "numeric" };
}

/** A work date — the day as written, never shifted by a timezone. */
function formatWorkDate(
  value: Date | number | string,
  locale: string,
  length: DateLength = "long",
): string {
  return new Intl.DateTimeFormat(locale, dateFormatOptions(length)).format(parseWorkDate(value));
}

/**
 * An instant, rendered in the company's timezone.
 *
 * Use it for anything that happened at a moment — a change document, an
 * upload, a login. Rendering those in the reader's browser timezone means two
 * people looking at the same audit trail disagree about when it happened.
 */
function formatInstant(
  value: Date | number | string,
  locale: string,
  timeZone: string,
  length: DateLength = "long",
): string {
  const zoned = toZonedTime(new Date(value), timeZone);
  return new Intl.DateTimeFormat(locale, {
    ...dateFormatOptions(length),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(zoned);
}

/** Only the day, or only the clock, of an instant — in the company's timezone. */
function formatInstantPart(
  value: Date | number | string,
  locale: string,
  timeZone: string,
  part: "day" | "time",
  length: DateLength = "long",
): string {
  const zoned = toZonedTime(new Date(value), timeZone);
  const options: Intl.DateTimeFormatOptions =
    part === "day"
      ? dateFormatOptions(length)
      : { hour: "2-digit", minute: "2-digit", hour12: false };
  return new Intl.DateTimeFormat(locale, options).format(zoned);
}

function formatNumberValue(
  value: number,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

/**
 * Money, formatted from its decimal string.
 *
 * `Intl.NumberFormat.prototype.format` accepts a string and formats its
 * digits exactly; handing it a `number` would have already lost them:
 *
 *   .format("12345678901234567.89")  // → $12,345,678,901,234,567.89
 *   .format( 12345678901234567.89 )  // → $12,345,678,901,234,568.00
 *
 * Note that this function does not round. Rounding a document to its
 * currency's decimals happens once, on the server, before posting —
 * rounding again here would produce a total that does not match the journal.
 */
function toDecimalString(value: Decimal | number | string): Decimal {
  if (typeof value === "string") return value as Decimal;
  return String(value) as Decimal;
}

function formatCurrencyValue(
  value: Decimal | number | string,
  locale: string,
  currency: string,
): string {
  const dec = toDecimalString(value);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).format(toIntlValue(dec));
}

export type MoneyTextOptions = {
  /** Overrides the company currency — a document in a foreign one. */
  currency?: string;
  /**
   * `sign` (default) writes `-Rp 1.500`; `parentheses` writes `(Rp 1.500)`,
   * the accounting convention for statements and ledgers.
   */
  negative?: "sign" | "parentheses";
};

function formatMoneyValue(
  value: Decimal | number | string,
  locale: string,
  currency: string,
  options?: MoneyTextOptions,
): string {
  const dec = toDecimalString(value);
  const code = options?.currency ?? currency;
  if (options?.negative === "parentheses" && isNegativeDecimal(dec)) {
    return `(${formatCurrencyValue(absDecimal(dec), locale, code)})`;
  }
  return formatCurrencyValue(dec, locale, code);
}

/**
 * Money as text, for the places that only accept a string — a badge label,
 * a toast, an `aria-label`, a sentence built by `t()`. Everywhere a node is
 * accepted, `<Money>` is the answer instead: it also owns alignment, zero and
 * colour.
 *
 * Reads the same company locale and currency as `useFormatters()`, without a
 * hook, so it works outside a component too. Inside one, prefer
 * `useFormatters().formatMoney` — it re-renders when the settings change.
 */
export function formatMoney(value: Decimal | number | string, options?: MoneyTextOptions): string {
  const { locale, numberLocale, currency } = getFormatterConfig();
  return formatMoneyValue(value, numberLocale ?? locale, currency, options);
}

/**
 * A percentage. `signed` is for a change rather than a share: +1.4% reads as
 * a movement, 1.4% reads as a quantity, and they are different facts.
 */
function formatPercentValue(
  value: Decimal | number | string,
  locale: string,
  options?: { decimals?: number; signed?: boolean },
): string {
  const dec = toDecimalString(value);
  const decimals = options?.decimals ?? 1;
  // `style: "percent"` wants the fraction, so 1.4% arrives as 0.014. The
  // point is moved textually rather than by `value / 100`, which is a float
  // division — on a rate carried to six decimals that is the difference
  // between a figure that reconciles and one off by a cent per line.
  return new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: options?.signed ? "exceptZero" : "auto",
  }).format(toIntlValue(shiftPointLeft(dec, 2)));
}

/**
 * How many decimals a unit carries. Precision comes from the *unit*, never
 * from the value: `12.5 kg` and `12.500 kg` are different claims about how
 * the thing was measured.
 */
const UOM_DECIMALS: Record<string, number> = {
  pcs: 0,
  unit: 0,
  box: 0,
  set: 0,
  kg: 3,
  g: 3,
  l: 3,
  ltr: 3,
  m: 2,
  mtr: 2,
  cm: 2,
  m2: 2,
  m3: 3,
  hour: 2,
};

export function unitDecimals(uom: string | undefined): number {
  return uom ? (UOM_DECIMALS[uom.toLowerCase()] ?? 0) : 0;
}

/** A quantity with its unit. The unit is part of the value, not a label. */
function formatQuantityValue(
  value: Decimal | number | string,
  locale: string,
  uom?: string,
): string {
  const dec = toDecimalString(value);
  const decimals = unitDecimals(uom);
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(toIntlValue(dec));
  return uom ? `${number} ${uom}` : number;
}

const RANGE_SEPARATOR = " – ";

/** Two work dates as one span. Collapses when both ends are the same day. */
function formatDateRangeValue(
  from: Date | number | string,
  to: Date | number | string,
  locale: string,
  length: DateLength = "short",
): string {
  const start = formatWorkDate(from, locale, length);
  const end = formatWorkDate(to, locale, length);
  return start === end ? start : `${start}${RANGE_SEPARATOR}${end}`;
}

/**
 * The currency's name in the reader's language — "US Dollar", "Euro". `Intl`
 * already carries these, so a new currency needs no translation key of its
 * own.
 */
function currencyNameValue(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "currency" }).of(code) ?? code;
  } catch {
    // An engine without the currency in its CLDR data returns the code,
    // which is still the thing the caller asked about.
    return code;
  }
}

/**
 * "2 days ago", but only inside a week. Beyond that a relative phrase stops
 * being easier than the date, so this returns null and the caller shows the
 * absolute date.
 */
function formatRelativeTimeValue(
  instant: Date | number | string,
  locale: string,
  now: Date = new Date(),
): string | null {
  const then = instant instanceof Date ? instant : new Date(instant);
  const days = Math.round((then.getTime() - now.getTime()) / 86_400_000);
  if (Math.abs(days) > 7) return null;

  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (Math.abs(days) >= 1) return relative.format(days, "day");

  const hours = Math.round((then.getTime() - now.getTime()) / 3_600_000);
  if (Math.abs(hours) >= 1) return relative.format(hours, "hour");

  const minutes = Math.round((then.getTime() - now.getTime()) / 60_000);
  return relative.format(minutes, "minute");
}

/**
 * Locale-aware formatters for `forms/` and `cells/` components.
 *
 * See the module-level comment for why the locale/timezone/currency are
 * hardcoded for now — this hook is the seam a later i18n-wiring phase will
 * update, so no consuming component needs to change.
 */
export function useFormatters() {
  const { locale, numberLocale, timeZone, currency } = useFormatterConfig();
  const numLocale = numberLocale ?? locale;

  return {
    locale,
    timeZone,
    currencyCode: currency,
    /** A work date — the day as written. Never shifted by a timezone. */
    formatDate: (value: Date | number | string, length: DateLength = "long") =>
      formatWorkDate(value, locale, length),
    /** An instant, rendered in the company's timezone. */
    formatDateTime: (value: Date | number | string, length: DateLength = "long") =>
      formatInstant(value, locale, timeZone, length),
    /**
     * The day an instant fell on, in the company's timezone — the grouping key
     * of an activity trail. `formatDate` would read the instant as a work date
     * and put a 23:30 event on the next day for anyone east of UTC.
     */
    formatInstantDate: (value: Date | number | string, length: DateLength = "long") =>
      formatInstantPart(value, locale, timeZone, "day", length),
    /** The clock time of an instant, in the company's timezone. */
    formatTime: (value: Date | number | string) =>
      formatInstantPart(value, locale, timeZone, "time"),
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
      formatNumberValue(value, numLocale, options),
    formatCurrency: (value: Decimal | number | string, overrideCurrency?: string) =>
      formatCurrencyValue(value, numLocale, overrideCurrency ?? currency),
    /** Money as text with the accounting options `<Money>` has — for string-only places. */
    formatMoney: (value: Decimal | number | string, options?: MoneyTextOptions) =>
      formatMoneyValue(value, numLocale, currency, options),
    formatPercent: (
      value: Decimal | number | string,
      options?: { decimals?: number; signed?: boolean },
    ) => formatPercentValue(value, numLocale, options),
    formatQuantity: (value: Decimal | number | string, uom?: string) =>
      formatQuantityValue(value, numLocale, uom),
    formatDateRange: (
      from: Date | number | string,
      to: Date | number | string,
      length: DateLength = "short",
    ) => formatDateRangeValue(from, to, locale, length),
    currencyName: (code?: string) => currencyNameValue(code ?? currency, locale),
    /** Null beyond a week — show the absolute date instead. */
    formatRelativeTime: (value: Date | number | string, now?: Date) =>
      formatRelativeTimeValue(value, locale, now),
  };
}
