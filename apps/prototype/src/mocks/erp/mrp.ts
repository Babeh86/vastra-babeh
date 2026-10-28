/**
 * MRP PPIC — satu tempat untuk gross-to-net, reservasi, safety stock, penerimaan terjadwal,
 * lot sizing, dan lead-time offset. Dipakai seed & handler supaya angkanya tidak pernah beda.
 *
 *   Gross  = qty per induk × (1 + scrap%)          (buy)
 *   Net    = Gross − (on hand − reserved) − incoming PO + safety stock
 *   Lot    = dibulatkan ke kelipatan MOQ part
 *   PO by  = tanggal butuh − lead time part
 */
import { compareDecimal, multiplyDecimal, roundDecimal, sumDecimals } from "@ozwals/utils";
import type { BomLine } from "@/features/ppic/ppic.api";
import { parts } from "../master/parts.mock";
import { qtyOf, reservedQty } from "../inventory/state";
import { getSetting } from "../settings.mock";

type PpicSettings = { defaultSafetyStock: string };

const dec = (v: string | null | undefined) => roundDecimal(v ?? "0", 2) ?? "0";

/** Safety stock default dari Settings PPIC (per part, di prototipe satu angka perusahaan). */
export function safetyStockOf(): string {
  return getSetting<PpicSettings>("ppic")?.defaultSafetyStock ?? "0";
}

const daysBetween = (from: string, to: string) =>
  Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);

export type MrpOptions = {
  branchId: string;
  /** Tanggal butuh (due date order) — dasar offset lead time. */
  needDate: string;
  /** Fungsi penerimaan terjadwal; seed memakai 0 karena PO belum dibangun. */
  incoming?: (partCode: string) => string;
  safetyStock?: string;
};

/** Hitung ulang semua baris BOM dengan angka MRP. Baris `make` tidak dibeli. */
export function applyMrp(lines: BomLine[], options: MrpOptions): BomLine[] {
  const today = new Date().toISOString().slice(0, 10);
  const incoming = options.incoming ?? (() => "0");
  const safety = options.safetyStock ?? safetyStockOf();

  return lines.map((l) => {
    const part = l.partId ? parts.find(l.partId) : undefined;
    const isBuy = l.type === "buy";
    const scrap = Number(l.scrapPct || 0);
    const gross = isBuy ? dec(multiplyDecimal(l.qtyPer, String(1 + scrap / 100)) ?? l.qtyPer) : l.qtyPer;
    const onHand = part ? dec(qtyOf(part.id, options.branchId, "stock")) : dec(l.onHand);
    const reserved = part ? dec(reservedQty(part.id, options.branchId, "stock")) : dec(l.reserved);
    const available = dec(sumDecimals([onHand, `-${reserved}`]));
    const incomingQty = isBuy && part ? dec(incoming(part.code)) : "0";
    const safetyQty = isBuy ? dec(safety) : "0";
    const net = isBuy
      ? dec(sumDecimals([gross, `-${available}`, `-${incomingQty}`, safetyQty]))
      : "0";
    const netPositive = compareDecimal(net, "0") === 1 ? net : "0";

    const moq = part?.moq && Number(part.moq) > 0 ? part.moq : "1";
    const lots = Number(netPositive) > 0 ? Math.ceil(Number(netPositive) / Number(moq)) : 0;
    const orderQty = String(lots * Number(moq));

    const lead = Number(l.leadTimeDays || 0);
    const poLatest = Number(orderQty) > 0 ? new Date(new Date(options.needDate).getTime() - lead * 86_400_000).toISOString().slice(0, 10) : null;

    return {
      ...l,
      uom: part ? l.uom : l.uom,
      onHand,
      reserved,
      safetyStock: safetyQty,
      minOrderQty: moq,
      gross,
      net: netPositive,
      orderQty,
      shortage: orderQty,
      poLatest,
      daysToOrder: poLatest ? daysBetween(today, poLatest) : 0,
    };
  });
}

/** Jumlah baris yang perlu dibeli (shortage > 0). */
export const shortageCountOf = (lines: BomLine[]) => lines.filter((l) => Number(l.shortage) > 0).length;
