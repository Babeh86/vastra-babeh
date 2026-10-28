/**
 * Model & aturan murni SO, surat jalan, dan retur (tanpa koleksi — dipakai seed dan handler).
 * Qty terkirim/diterima/diretur/sisa dan status turunan dihitung dari dokumen yang ada, tidak
 * disimpan, supaya tidak pernah tidak sinkron.
 */
import { compareDecimal, roundDecimal, subtractDecimal, sumDecimals } from "@ozwals/utils";
import { branches } from "../master/branches.mock";
import { issueNumber } from "../settings.mock";
import type { Activity, QuotationKind, QuotationLine, QuotationRow, Terms } from "./core";
import type { QuotationTotals } from "@ozwals/utils";

export type OrderStatus = "open" | "confirmed" | "in_ppic" | "ready" | "cancelled";
export type OrderDisplayStatus = OrderStatus | "partially_delivered" | "delivered";
export type SalesOrderRow = {
  id: string;
  number: string;
  quotationId?: string;
  quotationNumber?: string;
  replacementOf?: string;
  kind: QuotationKind;
  status: OrderStatus;
  customerId: string;
  branchId: string;
  salesId: string;
  salesName: string;
  date: string;
  po: { number: string; date: string; fileName: string };
  lines: QuotationLine[];
  discountPct: string;
  ppn: boolean;
  totals: QuotationTotals;
  terms: Terms;
  cancel?: { reason: string; by: string; at: string };
  /** Waktu gudang cabang menyatakan barang siap diambil (SD: siap gudang). */
  readyAt?: string;
  activity: Activity[];
  createdAt: string;
};

export type DeliveryStatus = "waiting" | "picking" | "in_transit" | "received" | "returned" | "cancelled";
export type DeliveryLine = { soLineId: string; type: QuotationLine["type"]; refId?: string; name: string; uom: string; qty: string };
export type DeliveryRow = {
  id: string;
  number: string;
  soId: string;
  soNumber: string;
  branchId: string;
  customerId: string;
  salesId: string;
  status: DeliveryStatus;
  lines: DeliveryLine[];
  shipTo: string;
  note?: string;
  pod?: { receiverName: string; receivedAt: string; photo: { name: string; size: number; type: string }; note?: string };
  cancel?: { reason: string; by: string; at: string };
  activity: Activity[];
  createdAt: string;
};

export type ReturnReason = "wrong_part" | "reject";
export type ReturnStatus = "submitted" | "received" | "cancelled";
export type ReturnLine = { soLineId: string; refId?: string; name: string; uom: string; qty: string; reason: ReturnReason };
export type SalesReturnRow = {
  id: string;
  number: string;
  deliveryId: string;
  deliveryNumber: string;
  soId: string;
  soNumber: string;
  branchId: string;
  customerId: string;
  salesId: string;
  status: ReturnStatus;
  lines: ReturnLine[];
  note?: string;
  replacementSoId?: string;
  activity: Activity[];
  createdAt: string;
};

const dec = (v: string | null | undefined) => roundDecimal(v ?? "0", 4) ?? "0";
const total = (values: string[]) => dec(sumDecimals(values.length ? values : ["0"]));
export const isPhysical = (l: { type: QuotationLine["type"] }) => l.type !== "service";

/** SO baru dari quotation Won — baris, harga, dan PO disalin. */
export function orderFromQuotation(q: QuotationRow, actor: Activity, date = new Date()): Omit<SalesOrderRow, "id"> {
  return {
    number: issueNumber("salesOrder", branches.find(q.branchId)?.code ?? "", date) ?? "SO",
    quotationId: q.id,
    quotationNumber: q.revision ? `${q.number}-R${q.revision}` : q.number,
    kind: q.kind,
    status: "open",
    customerId: q.customerId,
    branchId: q.branchId,
    salesId: q.salesId,
    salesName: q.salesName,
    date: date.toISOString().slice(0, 10),
    po: q.po!,
    lines: q.lines,
    discountPct: q.discountPct,
    ppn: q.ppn,
    totals: q.totals,
    terms: q.terms,
    activity: [actor],
    createdAt: date.toISOString(),
  };
}

/** Qty per baris SO dari surat jalan & retur yang tidak dibatalkan. */
export function lineProgress(so: SalesOrderRow, deliveries: DeliveryRow[], returns: SalesReturnRow[]) {
  const mine = deliveries.filter((d) => d.soId === so.id && d.status !== "cancelled");
  const rets = returns.filter((r) => r.soId === so.id && r.status !== "cancelled");
  return so.lines.map((l) => {
    const shipped = total(mine.flatMap((d) => d.lines.filter((x) => x.soLineId === l.id).map((x) => x.qty)));
    const received = total(mine.filter((d) => d.status === "received" || d.status === "returned").flatMap((d) => d.lines.filter((x) => x.soLineId === l.id).map((x) => x.qty)));
    const returned = total(rets.flatMap((r) => r.lines.filter((x) => x.soLineId === l.id).map((x) => x.qty)));
    const remaining = isPhysical(l) ? dec(subtractDecimal(l.qty, shipped)) : "0";
    return { ...l, shipped, received, returned, remaining };
  });
}

export function displayStatus(so: SalesOrderRow, lines: ReturnType<typeof lineProgress>): OrderDisplayStatus {
  if (so.status === "cancelled" || so.status === "open") return so.status;
  const physical = lines.filter(isPhysical);
  const anyReceived = physical.some((l) => compareDecimal(l.received, "0") === 1);
  const allReceived = physical.length > 0 && physical.every((l) => compareDecimal(l.received, l.qty) !== -1);
  if (allReceived) return "delivered";
  if (anyReceived) return "partially_delivered";
  return so.status;
}

/** Sudah diretur per baris SJ (retur tidak dibatalkan). */
export function returnedOnDelivery(deliveryId: string, soLineId: string, returns: SalesReturnRow[]) {
  return total(returns.filter((r) => r.deliveryId === deliveryId && r.status !== "cancelled").flatMap((r) => r.lines.filter((l) => l.soLineId === soLineId).map((l) => l.qty)));
}
