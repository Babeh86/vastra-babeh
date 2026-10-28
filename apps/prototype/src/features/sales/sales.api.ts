/**
 * KONTRAK + CLIENT Penjualan — Quotation & permintaan estimasi (jalur Engineering).
 *
 *   GET    /sales/quotations?q=&status=&expired=1&kind=&salesId=&from=&to=&page=&pageSize=&sort=  → Quotation[]
 *   GET    /sales/quotations/summary                    → QuotationSummary (kartu KPI)
 *   GET    /sales/quotations/{id}                       → Quotation (+ revisions, activity)
 *   POST   /sales/quotations          QuotationBody      → 201 Draft | 422
 *   PUT    /sales/quotations/{id}     QuotationBody      → Draft (revisi baru bila Created/Negotiation) | 409 bila Won/Lost
 *   DELETE /sales/quotations/{id}                        → 204 | 409 (hanya Draft yang belum pernah dikirim)
 *   POST   /sales/quotations/{id}/finalize               → Created | Waiting Approval (diskon > batas Sales)
 *   POST   /sales/quotations/{id}/approve|reject {note}  (sales.quotation.approve)
 *   POST   /sales/quotations/{id}/send                   → Negotiation
 *   POST   /sales/quotations/{id}/win  { number, date, fileName }  → Won
 *   POST   /sales/quotations/{id}/lose { reason, note }  → Lost
 *   POST   /sales/quotations/{id}/reopen                 (Superadmin) → Negotiation
 *   POST   /sales/quotations/{id}/duplicate              → 201 Draft
 *   GET    /sales/price-requests?status=&q=   POST /sales/price-requests  PriceRequestBody → 201
 *   POST   /sales/price-requests/{id}/quote              → 201 Quotation (Engineering, Draft)
 *
 * Harga part & jasa selalu diambil server dari master; angka total dihitung ulang server dengan
 * `computeQuotation` yang sama dengan pratinjau editor.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toDecimal, type Decimal, type ListQuery } from "@ozwals/types";
import type { EstimateConsumable, EstimateIndirect, EstimateLabor, EstimateMaterial, QuotationTotals } from "@ozwals/utils";
import { client, getPage } from "@/core/api";

export type QuotationKind = "customer" | "engineering";
export type QuotationStatus = "draft" | "waiting_approval" | "created" | "negotiation" | "won" | "lost";
export const QUOTATION_STATUSES: QuotationStatus[] = ["draft", "waiting_approval", "created", "negotiation", "won", "lost"];
export type LineType = "part" | "service" | "custom" | "item";
export const LOST_REASONS = ["price", "lead_time", "competitor", "cancelled", "other"] as const;

export type Availability = { branchId: string; code: string; qty: Decimal };
export type QuotationLine = { id: string; type: LineType; refId?: string; name: string; uom: string; qty: Decimal; unitPrice: Decimal; amount: Decimal; availability?: Availability[]; costPerUnit?: Decimal };
export type Terms = { paymentDays: number; validityDays: number; indent?: string; workDuration?: string; minOrder?: string; deliveryTime?: string };
export type Activity = { at: string; userId: string; userName: string; action: string; note?: string };
export type Snapshot = { revision: number; savedAt: string; userName: string; lines: QuotationLine[]; discountPct: Decimal; ppn: boolean; totals: QuotationTotals; terms: Terms };

type Raw = Omit<Quotation, "lines" | "discountPct" | "totals" | "revisions" | "estimate"> & {
  lines: (Omit<QuotationLine, "qty" | "unitPrice" | "amount" | "availability" | "costPerUnit"> & { qty: string; unitPrice: string; amount: string; availability?: { branchId: string; code: string; qty: string }[]; costPerUnit?: string })[];
  discountPct: string;
  totals: Record<keyof QuotationTotals, string>;
  revisions: (Omit<Snapshot, "lines" | "discountPct" | "totals"> & { lines: Raw["lines"]; discountPct: string; totals: Record<keyof QuotationTotals, string> })[];
  estimate?: RawEstimate;
};

export type Quotation = {
  id: string;
  number: string;
  displayNumber: string;
  revision: number;
  kind: QuotationKind;
  status: QuotationStatus;
  expired: boolean;
  /** SO yang dibuat saat Won. */
  order?: { id: string; number: string };
  customerId: string;
  branchId: string;
  salesId: string;
  salesName: string;
  date: string;
  validUntil: string;
  lines: QuotationLine[];
  discountPct: Decimal;
  ppn: boolean;
  totals: QuotationTotals;
  terms: Terms;
  notes?: string;
  priceRequestId?: string;
  /** Nomor price request asal — jalur Engineering. */
  priceRequestNumber?: string;
  /** Rincian HPP dari Engineering: acuan Sales menentukan harga jual. */
  estimate?: Estimate;
  po?: { number: string; date: string; fileName: string };
  lost?: { reason: string; note?: string };
  approval?: { requestedAt: string; requestedBy: string; decidedAt?: string; decidedBy?: string; approved?: boolean; note?: string };
  sentAt?: string;
  revisions: Snapshot[];
  activity: Activity[];
  createdAt: string;
  updatedAt: string;
};

export type LineInput = { type: LineType; refId?: string; name?: string; uom?: string; qty: string; unitPrice?: string };
export type QuotationBody = {
  kind: QuotationKind;
  customerId: string;
  date?: string;
  lines: LineInput[];
  discountPct: string;
  ppn: boolean;
  terms: Terms;
  notes?: string;
  priceRequestId?: string;
};

export type QuotationSummary = { openValue: Decimal; winRate: Decimal; waitingApproval: number; expired: number; awaitingSo: number };

export type PriceRequestStatus = "requested" | "on_process" | "waiting_approval" | "estimated" | "quoted";

/** Rincian HPP dari Engineering (006). Qty desimal dipakai editor; mentah = string. */
export type RawEstimate = {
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
export type Estimate = Omit<RawEstimate, "total1" | "total2" | "hpp" | "hppPerUnit"> & { total1: Decimal; total2: Decimal; hpp: Decimal; hppPerUnit: Decimal };
type RawPriceRequest = Omit<PriceRequest, "qty" | "estimate"> & { qty: string; estimate?: RawEstimate };
export type PriceRequest = {
  id: string;
  number: string;
  customerId: string;
  title: string;
  qty: Decimal;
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
export type PriceRequestBody = { customerId: string; title: string; qty: string; materialId?: string; files: { name: string; size: number; type: string }[]; note?: string };

const mapTotals = (t: Record<keyof QuotationTotals, string>): QuotationTotals =>
  Object.fromEntries(Object.entries(t).map(([k, v]) => [k, toDecimal(v)])) as QuotationTotals;
const mapLine = (l: Raw["lines"][number]): QuotationLine => ({
  ...l,
  qty: toDecimal(l.qty),
  unitPrice: toDecimal(l.unitPrice),
  amount: toDecimal(l.amount),
  availability: l.availability?.map((a) => ({ ...a, qty: toDecimal(a.qty) })),
  costPerUnit: l.costPerUnit ? toDecimal(l.costPerUnit) : undefined,
});
export const mapEstimate = (e: RawEstimate): Estimate => ({ ...e, total1: toDecimal(e.total1), total2: toDecimal(e.total2), hpp: toDecimal(e.hpp), hppPerUnit: toDecimal(e.hppPerUnit) });
const mapQuotation = (r: Raw): Quotation => ({
  ...r,
  lines: r.lines.map(mapLine),
  discountPct: toDecimal(r.discountPct),
  totals: mapTotals(r.totals),
  revisions: r.revisions.map((v) => ({ ...v, lines: v.lines.map(mapLine), discountPct: toDecimal(v.discountPct), totals: mapTotals(v.totals) })),
  estimate: r.estimate ? mapEstimate(r.estimate) : undefined,
});
export const mapPriceRequest = (r: RawPriceRequest): PriceRequest => ({ ...r, qty: toDecimal(r.qty), estimate: r.estimate ? mapEstimate(r.estimate) : undefined });

const Q = "/sales/quotations";
export const listQuotations = (query: ListQuery & { q?: string }) => getPage(Q, query, mapQuotation);
export const getQuotation = async (id: string) => mapQuotation(await client.get<Raw>(`${Q}/${id}`));
export async function getSummary(): Promise<QuotationSummary> {
  const r = await client.get<{ openValue: string; winRate: string; waitingApproval: number; expired: number; awaitingSo: number }>(`${Q}/summary`);
  return { ...r, openValue: toDecimal(r.openValue), winRate: toDecimal(r.winRate) };
}
export const createQuotation = async (body: QuotationBody) => mapQuotation(await client.post<Raw>(Q, body));
export const updateQuotation = async (id: string, body: QuotationBody) => mapQuotation(await client.put<Raw>(`${Q}/${id}`, body));
export const deleteQuotation = (id: string) => client.delete<void>(`${Q}/${id}`);
export type QuotationAction = "finalize" | "approve" | "reject" | "send" | "win" | "lose" | "reopen" | "duplicate";
export const quotationAction = async (id: string, action: QuotationAction, payload: object = {}) => mapQuotation(await client.post<Raw>(`${Q}/${id}/${action}`, payload));

const P = "/sales/price-requests";
export const listPriceRequests = (query: ListQuery & { q?: string }) => getPage(P, query, mapPriceRequest);
export const createPriceRequest = async (body: PriceRequestBody) => mapPriceRequest(await client.post<RawPriceRequest>(P, body));
export const quotePriceRequest = async (id: string) => mapQuotation(await client.post<Raw>(`${P}/${id}/quote`, {}));

// ── Hooks ───────────────────────────────────────────────────────────────────
export const salesKeys = { quotations: ["sales", "quotations"] as const, priceRequests: ["sales", "price-requests"] as const };

export const useQuotations = (query: ListQuery & { q?: string }) =>
  useQuery({ queryKey: [...salesKeys.quotations, "list", query], queryFn: () => listQuotations(query), placeholderData: keepPreviousData });
export const useQuotation = (id: string | undefined) => useQuery({ queryKey: [...salesKeys.quotations, "detail", id], queryFn: () => getQuotation(id!), enabled: !!id });
export const useQuotationSummary = () => useQuery({ queryKey: [...salesKeys.quotations, "summary"], queryFn: getSummary });

function useRefresh() {
  const qc = useQueryClient();
  return (q?: Quotation) => {
    if (q) qc.setQueryData([...salesKeys.quotations, "detail", q.id], q);
    void qc.invalidateQueries({ queryKey: ["sales"] });
    void qc.invalidateQueries({ queryKey: ["engineering"] }); // status price request ikut berubah
  };
}
export function useSaveQuotation() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, body }: { id?: string; body: QuotationBody }) => (id ? updateQuotation(id, body) : createQuotation(body)), onSuccess: refresh });
}
export function useQuotationAction() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, action, payload }: { id: string; action: QuotationAction; payload?: object }) => quotationAction(id, action, payload), onSuccess: refresh });
}
export function useDeleteQuotation() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: deleteQuotation, onSuccess: () => refresh() });
}

export const usePriceRequests = (query: ListQuery & { q?: string }) =>
  useQuery({ queryKey: [...salesKeys.priceRequests, query], queryFn: () => listPriceRequests(query), placeholderData: keepPreviousData });
export function useCreatePriceRequest() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: createPriceRequest, onSuccess: () => refresh() });
}
export function useQuotePriceRequest() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: quotePriceRequest, onSuccess: refresh });
}
