import type { Decimal } from "@ozwals/types";
import { multiplyDecimal, percentOfDecimal, roundDecimal, subtractDecimal, sumDecimals } from "./decimalMath";

/**
 * Hitungan penawaran / dokumen jual — fungsi murni, dipakai editor (pratinjau langsung) dan
 * "server" (angka resmi) supaya keduanya tidak pernah berbeda.
 *
 *   Subtotal (part + item engineering, jasa, custom)
 *   − Diskon % dari subtotal
 *   = DPP
 *   + PPN (opsional, default 11%) dari DPP
 *   = Total
 *
 * Semua dibulatkan ke rupiah utuh per baris lalu per total. Nilai tidak valid dihitung 0.
 */
export type QuotationLineType = "part" | "service" | "custom" | "item";
export type QuotationMathLine = { type: QuotationLineType; qty: string; unitPrice: string };
export type QuotationTotals = {
  subtotalParts: Decimal;
  subtotalServices: Decimal;
  subtotalCustom: Decimal;
  subtotal: Decimal;
  discount: Decimal;
  dpp: Decimal;
  ppnAmount: Decimal;
  total: Decimal;
};

const rupiah = (v: string | null | undefined): Decimal => (roundDecimal(v ?? "0", 0) ?? "0") as Decimal;
const sum = (values: string[]) => rupiah(sumDecimals(values.length ? values : ["0"]));

export function lineAmount(qty: string, unitPrice: string): Decimal {
  return rupiah(multiplyDecimal(qty || "0", unitPrice || "0"));
}

export function computeQuotation(lines: QuotationMathLine[], discountPct: string, ppn: boolean, ppnRate = "11"): { amounts: Decimal[]; totals: QuotationTotals } {
  const amounts = lines.map((l) => lineAmount(l.qty, l.unitPrice));
  const by = (types: QuotationLineType[]) => sum(amounts.filter((_, i) => types.includes(lines[i]!.type)));
  const subtotalParts = by(["part", "item"]);
  const subtotalServices = by(["service"]);
  const subtotalCustom = by(["custom"]);
  const subtotal = sum([subtotalParts, subtotalServices, subtotalCustom]);
  const discount = rupiah(percentOfDecimal(subtotal, discountPct || "0"));
  const dpp = rupiah(subtractDecimal(subtotal, discount));
  const ppnAmount = ppn ? rupiah(percentOfDecimal(dpp, ppnRate)) : ("0" as Decimal);
  const total = sum([dpp, ppnAmount]);
  return { amounts, totals: { subtotalParts, subtotalServices, subtotalCustom, subtotal, discount, dpp, ppnAmount, total } };
}
