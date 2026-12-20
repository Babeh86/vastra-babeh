/**
 * Aturan quotation yang dipakai endpoint dan seed: normalisasi baris (harga part/jasa selalu
 * dari master), hitungan (fungsi bersama `computeQuotation`), ketersediaan Ready/Indent dari
 * saldo gudang, dan batas diskon per peran.
 */
import { compareDecimal, computeQuotation, sumDecimals, type EstimateConsumable, type EstimateIndirect, type EstimateLabor, type EstimateMaterial, type QuotationTotals } from "@ozwals/utils";
import type { DemoUser, Say } from "@ozwals/mock-server";
import { branches } from "../master/branches.mock";
import { parts, services } from "../master/parts.mock";
import { uoms } from "../master/references.mock";
import { users } from "../master/users.mock";
import { balances } from "../inventory/state";
import { getSetting } from "../settings.mock";

export type QuotationKind = "customer" | "engineering";
export type QuotationStatus = "draft" | "waiting_approval" | "created" | "negotiation" | "won" | "lost";
export type LineType = "part" | "service" | "custom" | "item";

export type QuotationLine = { id: string; type: LineType; refId?: string; name: string; uom: string; qty: string; unitPrice: string; amount: string; costPerUnit?: string };
export type Terms = { paymentDays: number; validityDays: number; indent?: string; workDuration?: string; minOrder?: string; deliveryTime?: string };
export type Activity = { at: string; userId: string; userName: string; action: string; note?: string };
export type Snapshot = { revision: number; savedAt: string; userName: string; lines: QuotationLine[]; discountPct: string; ppn: boolean; totals: QuotationTotals; terms: Terms };

export type QuotationRow = {
  id: string;
  number: string;
  revision: number;
  kind: QuotationKind;
  status: QuotationStatus;
  customerId: string;
  branchId: string;
  salesId: string;
  salesName: string;
  date: string;
  validUntil: string;
  lines: QuotationLine[];
  discountPct: string;
  ppn: boolean;
  totals: QuotationTotals;
  terms: Terms;
  notes?: string;
  priceRequestId?: string;
  po?: { number: string; date: string; fileName: string };
  lost?: { reason: string; note?: string };
  approval?: { requestedAt: string; requestedBy: string; decidedAt?: string; decidedBy?: string; approved?: boolean; note?: string };
  sentAt?: string;
  revisions: Snapshot[];
  activity: Activity[];
  createdAt: string;
  updatedAt: string;
};

export type PriceRequestStatus = "requested" | "on_process" | "waiting_approval" | "estimated" | "quoted";

/** Rincian HPP yang diisi Engineering (006). Hanya biaya pokok — harga jual ditentukan Sales. */
export type Estimate = {
  material: EstimateMaterial[];
  labor: EstimateLabor[];
  consumable: EstimateConsumable[];
  indirect: EstimateIndirect;
  drawings: { name: string; size: number; type: string }[];
  total1: string;
  total2: string;
  hpp: string;
  hppPerUnit: string;
  note?: string;
  by: string;
  at: string;
};
export type PriceRequestRow = {
  id: string;
  number: string;
  customerId: string;
  title: string;
  qty: string;
  materialId?: string;
  files: { name: string; size: number; type: string }[];
  note?: string;
  status: PriceRequestStatus;
  estimate?: Estimate;
  quotationId?: string;
  salesId: string;
  salesName: string;
  createdAt: string;
};

export type LineInput = { type: LineType; refId?: string; name?: string; uom?: string; qty: string; unitPrice?: string; costPerUnit?: string };

const isQty = (v: unknown) => typeof v === "string" && /^\d+(\.\d+)?$/.test(v) && compareDecimal(v, "0") === 1;
const isPrice = (v: unknown) => typeof v === "string" && /^\d+(\.\d+)?$/.test(v);
const uomCode = (id: string | undefined) => uoms.find(id ?? "")?.code ?? "PCS";
let lineSeq = 0;
const lineId = () => `ln-${Date.now().toString(36)}${(lineSeq++).toString(36)}`;

/** Harga part/jasa diambil dari master; item engineering dari estimasi; custom bebas. */
export function normalizeLines(input: LineInput[], s: Say): { lines: QuotationLine[]; errors: Record<string, string[]> } {
  const errors: Record<string, string[]> = {};
  const lines: QuotationLine[] = [];
  (input ?? []).forEach((l, i) => {
    if (!isQty(l.qty)) errors[`lines.${i}.qty`] = [s("Qty harus lebih dari 0.", "Qty must be greater than 0.")];
    let name = l.name?.trim() ?? "";
    let uom = l.uom?.trim() || "PCS";
    let unitPrice = l.unitPrice ?? "0";
    if (l.type === "part") {
      const p = parts.find(l.refId ?? "");
      if (!p) errors[`lines.${i}.refId`] = [s("Part tidak ditemukan.", "Part not found.")];
      else if (!p.sellPrice) errors[`lines.${i}.refId`] = [s(`Harga jual ${p.code} belum diisi di Master Part.`, `${p.code} has no sell price in Master Part.`)];
      else {
        name = p.name;
        uom = uomCode(p.uomId);
        unitPrice = p.sellPrice;
      }
    } else if (l.type === "service") {
      const sv = services.find(l.refId ?? "");
      if (!sv) errors[`lines.${i}.refId`] = [s("Jasa tidak ditemukan.", "Service not found.")];
      else {
        name = sv.name;
        uom = uomCode(sv.uomId);
        unitPrice = sv.price;
      }
    } else if (l.type === "item") {
      // Item engineering: nama & qty dari estimasi, tetapi harga diisi Sales di quotation.
      if (!name) errors[`lines.${i}.name`] = [s("Nama item wajib diisi.", "Item name is required.")];
      if (!isPrice(unitPrice)) errors[`lines.${i}.unitPrice`] = [s("Harga wajib diisi.", "Price is required.")];
    } else {
      if (!name) errors[`lines.${i}.name`] = [s("Nama wajib diisi.", "Name is required.")];
      if (!isPrice(unitPrice)) errors[`lines.${i}.unitPrice`] = [s("Harga tidak valid.", "Invalid price.")];
    }
    lines.push({ id: lineId(), type: l.type, refId: l.refId, name, uom, qty: l.qty, unitPrice, amount: "0", costPerUnit: l.costPerUnit });
  });
  if (!lines.length) errors.lines = [s("Minimal satu baris.", "At least one line.")];
  return { lines, errors };
}

export function withTotals(lines: QuotationLine[], discountPct: string, ppn: boolean) {
  const { amounts, totals } = computeQuotation(lines, discountPct, ppn);
  return { lines: lines.map((l, i) => ({ ...l, amount: amounts[i]! })), totals };
}

/** Qty siap per cabang (stock + fg) untuk sebuah part. */
export function availabilityOf(partId: string) {
  return branches.all().map((b) => ({
    branchId: b.id,
    code: b.code,
    qty: sumDecimals(balances.where((x) => x.partId === partId && x.branchId === b.id && (x.store === "stock" || x.store === "fg")).map((x) => x.qty).concat("0")) ?? "0",
  }));
}

type SalesSettings = { maxDiscountSalesPct: string; maxDiscountManagerPct: string };
export const discountLimits = () => getSetting<SalesSettings>("sales") ?? { maxDiscountSalesPct: "5", maxDiscountManagerPct: "15" };

export const isSuperadmin = (u: DemoUser) => u.permissions.includes("*");
export const canApprove = (u: DemoUser) => isSuperadmin(u) || u.permissions.includes("sales.quotation.approve");
export const branchOfUser = (id: string) => users.find(id)?.branchId ?? null;

/**
 * Cakupan dokumen penjualan per cabang: Superadmin semua cabang, Sales Manager semua dokumen
 * cabangnya, Sales hanya miliknya. Peran lain yang punya akses baca (Warehouse, Accounting)
 * melihat **semua dokumen cabangnya**.
 */
export function canSee(u: DemoUser, doc: { branchId: string; salesId?: string }) {
  if (isSuperadmin(u)) return true;
  const branch = branchOfUser(u.id);
  if (canApprove(u)) return branch === null || branch === doc.branchId;
  // Warehouse (dan peran non-sales yang punya izin baca dokumen penjualan) melihat cabangnya.
  if (u.permissions.includes("warehouse.movement.read") || !u.permissions.includes("sales.quotation.write")) return branch === null || branch === doc.branchId;
  return doc.salesId === u.id;
}

/** Batas diskon peran ini; null = tanpa batas. */
export function maxDiscountFor(u: DemoUser): { own: string | null; hard: string | null } {
  if (isSuperadmin(u)) return { own: null, hard: null };
  const lim = discountLimits();
  return canApprove(u) ? { own: lim.maxDiscountManagerPct, hard: lim.maxDiscountManagerPct } : { own: lim.maxDiscountSalesPct, hard: lim.maxDiscountManagerPct };
}

export function addDays(iso: string, days: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
