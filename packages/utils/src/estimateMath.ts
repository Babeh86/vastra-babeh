import type { Decimal } from "@ozwals/types";
import { divideDecimal, multiplyDecimal, percentOfDecimal, roundDecimal, sumDecimals } from "./decimalMath";

/**
 * Hitungan HPP estimasi Engineering — fungsi murni, dipakai editor (pratinjau) dan "server"
 * (angka resmi). Engineering hanya menentukan HPP (biaya pokok) untuk keseluruhan job; harga jual
 * ditentukan Sales di quotation.
 *
 *   Direct   = Material (qty × harga Inventory) + Labor (orang × jam × tarif) + Consumable (nominal)
 *   Total 1  = Direct
 *   Total 2  = Σ (Total 1 × indirect%)   (overhead, admin, depresiasi, safety, maintenance)
 *   HPP      = Total 1 + Total 2
 *   HPP/unit = HPP ÷ qty job
 *
 * Semua dibulatkan ke rupiah utuh. Nilai tidak valid dihitung 0.
 */
export type EstimateMaterial = { id: string; partId: string; qty: string };
export type EstimateLabor = { id: string; desc: string; people: string; hours: string; rate: string };
export type EstimateConsumable = { id: string; desc: string; amount: string };
export type EstimateIndirect = { overheadPct: string; adminPct: string; depreciationPct: string; safetyPct: string; maintenancePct: string };
export const INDIRECT_KEYS = ["overheadPct", "adminPct", "depreciationPct", "safetyPct", "maintenancePct"] as const;

export type EstimateInput = {
  material: EstimateMaterial[];
  labor: EstimateLabor[];
  consumable: EstimateConsumable[];
  indirect: EstimateIndirect;
};

export type EstimateTotals = {
  materialTotal: Decimal;
  laborTotal: Decimal;
  consumableTotal: Decimal;
  total1: Decimal;
  indirectAmounts: Record<keyof EstimateIndirect, Decimal>;
  total2: Decimal;
  hpp: Decimal;
  hppPerUnit: Decimal;
};

const rupiah = (v: string | null | undefined): Decimal => (roundDecimal(v ?? "0", 0) ?? "0") as Decimal;
const sum = (values: string[]) => rupiah(sumDecimals(values.length ? values : ["0"]));

export function materialAmount(qty: string, unitPrice: string): Decimal {
  return rupiah(multiplyDecimal(qty || "0", unitPrice || "0"));
}
export function laborAmount(l: EstimateLabor): Decimal {
  return rupiah(multiplyDecimal(multiplyDecimal(l.people || "0", l.hours || "0") ?? "0", l.rate || "0"));
}

/** `priceOf` memberi harga Inventory per part (kosong → 0). `qty` = qty job (untuk HPP/unit). */
export function computeEstimate(input: EstimateInput, qty: string, priceOf: (partId: string) => string): EstimateTotals {
  const materialAmounts = input.material.map((m) => materialAmount(m.qty, priceOf(m.partId)));
  const laborAmounts = input.labor.map(laborAmount);
  const materialTotal = sum(materialAmounts);
  const laborTotal = sum(laborAmounts);
  const consumableTotal = sum(input.consumable.map((c) => rupiah(c.amount)));
  const total1 = sum([materialTotal, laborTotal, consumableTotal]);
  const indirectAmounts = Object.fromEntries(INDIRECT_KEYS.map((k) => [k, rupiah(percentOfDecimal(total1, input.indirect[k] || "0"))])) as Record<keyof EstimateIndirect, Decimal>;
  const total2 = sum(Object.values(indirectAmounts));
  const hpp = sum([total1, total2]);
  const q = qty && Number(qty) > 0 ? qty : "1";
  const hppPerUnit = rupiah(divideDecimal(hpp, q, 0));
  return { materialTotal, laborTotal, consumableTotal, total1, indirectAmounts, total2, hpp, hppPerUnit };
}
