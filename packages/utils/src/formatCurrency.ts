import type { Decimal } from "@ozwals/types";

import { toIntlValue } from "./decimalOps";

/**
 * Money, formatted from its decimal string.
 *
 * Takes a `Decimal`, not a `number`: `Intl.NumberFormat.format` formats a
 * string's digits exactly, while a `number` has already lost them for any
 * amount past 2^53. Prefer `useFormatters()` inside components — it resolves
 * locale and company currency; this standalone form is for call sites with
 * no React context.
 */
export function formatCurrency(
  value: Decimal | number | string,
  currency: string = "IDR",
  locale: string = "id-ID",
): string {
  const str = typeof value === "string" ? value : String(value);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(toIntlValue(str as Decimal));
}
