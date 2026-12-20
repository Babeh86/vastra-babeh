/**
 * KONTRAK + CLIENT Sales Order, surat jalan, retur, Customer 360 (005).
 * Cakupan per cabang: Sales melihat miliknya, Sales Manager & Warehouse cabangnya, Superadmin semua.
 *
 *   GET    /sales/orders?q=&kind=&status=&customerId=   GET /sales/orders/summary   GET /sales/orders/{id}
 *   GET    /sales/orders/{id}/stock                      → kekurangan stok part di cabang SO
 *   POST   /sales/orders/{id}/confirm { matches, note }  → Confirmed | Di PPIC | Cancelled (tidak sesuai → quotation dibuka)
 *   POST   /sales/orders/{id}/cancel  { reason }         → 409 bila sudah ada surat jalan
 *   GET    /sales/deliveries?status=&soId=&q=   GET /sales/deliveries/{id}   GET /sales/deliveries/{id}/returnable
 *   POST   /sales/deliveries { soId, lines:[{lineId, qty}], shipTo?, note? }  → 201 | 422 (melebihi sisa)
 *   POST   /sales/deliveries/{id}/confirm | pick (Warehouse cabang; stok keluar, 403/409) | cancel {reason}
 *   POST   /sales/deliveries/{id}/pod { receiverName, receivedAt, photo, note }  → Diterima | 422
 *   GET    /sales/returns?status=   GET /sales/returns/{id}
 *   POST   /sales/returns { deliveryId, lines:[{lineId, qty, reason}], note }  → 201
 *   POST   /sales/returns/{id}/receive (Warehouse cabang) | cancel {reason} | replacement-order → 201 SO
 *   GET    /sales/customers/{id}/overview                → Customer 360
 *
 * Qty terkirim/diterima/diretur/sisa dan status Terkirim sebagian/Terkirim dihitung server dari
 * surat jalan & retur yang ada (tidak disimpan).
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toDecimal, type Decimal, type ListQuery } from "@ozwals/types";
import type { QuotationTotals } from "@ozwals/utils";
import { client, getPage } from "@/core/api";
import type { Activity, LineType, QuotationKind, QuotationLine, QuotationStatus, Terms } from "./sales.api";

type RawLine = Omit<QuotationLine, "qty" | "unitPrice" | "amount" | "availability"> & { qty: string; unitPrice: string; amount: string };
const mapTotals = (t: Record<keyof QuotationTotals, string>): QuotationTotals => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, toDecimal(v)])) as QuotationTotals;

// ── Sales Order ─────────────────────────────────────────────────────────────
export type OrderStatus = "open" | "confirmed" | "in_ppic" | "ready" | "partially_delivered" | "delivered" | "cancelled";
export const ORDER_STATUSES: OrderStatus[] = ["open", "confirmed", "in_ppic", "ready", "partially_delivered", "delivered", "cancelled"];
export type OrderLine = QuotationLine & { shipped: Decimal; received: Decimal; returned: Decimal; remaining: Decimal };
type DocRef<S> = { id: string; number: string; status: S; createdAt: string };
export type SalesOrder = {
  id: string;
  number: string;
  quotationId?: string;
  quotationNumber?: string;
  replacementOf?: string;
  kind: QuotationKind;
  status: "open" | "confirmed" | "in_ppic" | "ready" | "cancelled";
  displayStatus: OrderStatus;
  customerId: string;
  branchId: string;
  salesId: string;
  salesName: string;
  date: string;
  po: { number: string; date: string; fileName: string };
  lines: OrderLine[];
  discountPct: Decimal;
  ppn: boolean;
  totals: QuotationTotals;
  terms: Terms;
  cancel?: { reason: string; by: string; at: string };
  activity: Activity[];
  deliveries: DocRef<DeliveryStatus>[];
  returns: DocRef<ReturnStatus>[];
  createdAt: string;
};
type RawOrder = Omit<SalesOrder, "lines" | "discountPct" | "totals"> & {
  lines: (RawLine & { shipped: string; received: string; returned: string; remaining: string })[];
  discountPct: string;
  totals: Record<keyof QuotationTotals, string>;
};
const mapOrder = (r: RawOrder): SalesOrder => ({
  ...r,
  lines: r.lines.map((l) => ({
    ...l,
    qty: toDecimal(l.qty),
    unitPrice: toDecimal(l.unitPrice),
    amount: toDecimal(l.amount),
    shipped: toDecimal(l.shipped),
    received: toDecimal(l.received),
    returned: toDecimal(l.returned),
    remaining: toDecimal(l.remaining),
  })),
  discountPct: toDecimal(r.discountPct),
  totals: mapTotals(r.totals),
});
export type StockCheck = { lineId: string; partId: string; name: string; uom: string; needed: Decimal; available: Decimal; short: boolean; others: { branchId: string; code: string; qty: Decimal }[] };
export type OrderSummary = { open: number; toDeliver: number; partial: number; monthValue: Decimal; statusCounts: Record<OrderStatus, number> };

const O = "/sales/orders";
export const listOrders = (query: ListQuery & { q?: string }) => getPage(O, query, mapOrder);
export const getOrder = async (id: string) => mapOrder(await client.get<RawOrder>(`${O}/${id}`));
export async function getOrderSummary(kind = ""): Promise<OrderSummary> {
  const r = await client.get<{ open: number; toDeliver: number; partial: number; monthValue: string; statusCounts: Record<OrderStatus, number> }>(
    `${O}/summary${kind ? `?kind=${kind}` : ""}`,
  );
  return { ...r, monthValue: toDecimal(r.monthValue) };
}
export async function getOrderStock(id: string): Promise<StockCheck[]> {
  type Raw = Omit<StockCheck, "needed" | "available" | "others"> & { needed: string; available: string; others: { branchId: string; code: string; qty: string }[] };
  const rows = await client.get<Raw[]>(`${O}/${id}/stock`);
  return rows.map((r) => ({ ...r, needed: toDecimal(r.needed), available: toDecimal(r.available), others: r.others.map((o) => ({ ...o, qty: toDecimal(o.qty) })) }));
}
export const orderAction = async (id: string, action: "confirm" | "cancel" | "ready", payload: object) => mapOrder(await client.post<RawOrder>(`${O}/${id}/${action}`, payload));

// ── Surat jalan ─────────────────────────────────────────────────────────────
export type DeliveryStatus = "waiting" | "picking" | "in_transit" | "received" | "returned" | "cancelled";
export const DELIVERY_STATUSES: DeliveryStatus[] = ["waiting", "picking", "in_transit", "received", "returned", "cancelled"];
export type FileRef = { name: string; size: number; type: string };
export type DeliveryLine = { soLineId: string; type: LineType; refId?: string; name: string; uom: string; qty: Decimal };
export type Delivery = {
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
  pod?: { receiverName: string; receivedAt: string; photo: FileRef; note?: string };
  cancel?: { reason: string; by: string; at: string };
  activity: Activity[];
  createdAt: string;
};
type RawDelivery = Omit<Delivery, "lines"> & { lines: (Omit<DeliveryLine, "qty"> & { qty: string })[] };
const mapDelivery = (r: RawDelivery): Delivery => ({ ...r, lines: r.lines.map((l) => ({ ...l, qty: toDecimal(l.qty) })) });
export type DeliveryBody = { soId: string; lines: { lineId: string; qty: string }[]; shipTo?: string; note?: string };
export type PodBody = { receiverName: string; receivedAt: string; photo: FileRef; note?: string };
export type DeliveryAction = "confirm" | "pick" | "pod" | "cancel";

const D = "/sales/deliveries";
export const listDeliveries = (query: ListQuery & { q?: string }) => getPage(D, query, mapDelivery);
export const getDelivery = async (id: string) => mapDelivery(await client.get<RawDelivery>(`${D}/${id}`));
export const createDelivery = async (body: DeliveryBody) => mapDelivery(await client.post<RawDelivery>(D, body));
export const deliveryAction = async (id: string, action: DeliveryAction, payload: object = {}) => mapDelivery(await client.post<RawDelivery>(`${D}/${id}/${action}`, payload));
export async function getReturnable(deliveryId: string) {
  const rows = await client.get<(Omit<DeliveryLine, "qty"> & { qty: string; returnable: string })[]>(`${D}/${deliveryId}/returnable`);
  return rows.map((r) => ({ ...r, qty: toDecimal(r.qty), returnable: toDecimal(r.returnable) }));
}

// ── Retur ───────────────────────────────────────────────────────────────────
export type ReturnStatus = "submitted" | "received" | "cancelled";
export type ReturnReason = "wrong_part" | "reject";
export type ReturnLine = { soLineId: string; refId?: string; name: string; uom: string; qty: Decimal; reason: ReturnReason };
export type SalesReturn = {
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
type RawReturn = Omit<SalesReturn, "lines"> & { lines: (Omit<ReturnLine, "qty"> & { qty: string })[] };
const mapReturn = (r: RawReturn): SalesReturn => ({ ...r, lines: r.lines.map((l) => ({ ...l, qty: toDecimal(l.qty) })) });
export type ReturnBody = { deliveryId: string; lines: { lineId: string; qty: string; reason: ReturnReason }[]; note?: string };

const R = "/sales/returns";
export const listReturns = (query: ListQuery) => getPage(R, query, mapReturn);
export const createReturn = async (body: ReturnBody) => mapReturn(await client.post<RawReturn>(R, body));
export const returnAction = async (id: string, action: "receive" | "cancel", payload: object = {}) => mapReturn(await client.post<RawReturn>(`${R}/${id}/${action}`, payload));
export const createReplacementOrder = async (id: string) => mapOrder(await client.post<RawOrder>(`${R}/${id}/replacement-order`, {}));

// ── Customer 360 ────────────────────────────────────────────────────────────
export type CustomerOverview = {
  orderValue12m: Decimal;
  openQuotations: number;
  winRate: Decimal;
  quotations: { id: string; number: string; status: QuotationStatus; total: Decimal; date: string }[];
  orders: { id: string; number: string; status: OrderStatus; total: Decimal; date: string }[];
  deliveries: { id: string; number: string; status: DeliveryStatus; date: string }[];
  returns: { id: string; number: string; status: ReturnStatus; date: string }[];
};
export async function getCustomerOverview(id: string): Promise<CustomerOverview> {
  type RawOverview = Omit<CustomerOverview, "orderValue12m" | "winRate" | "quotations" | "orders"> & {
    orderValue12m: string;
    winRate: string;
    quotations: (Omit<CustomerOverview["quotations"][number], "total"> & { total: string })[];
    orders: (Omit<CustomerOverview["orders"][number], "total"> & { total: string })[];
  };
  const r = await client.get<RawOverview>(`/sales/customers/${id}/overview`);
  return {
    ...r,
    orderValue12m: toDecimal(r.orderValue12m),
    winRate: toDecimal(r.winRate),
    quotations: r.quotations.map((q) => ({ ...q, total: toDecimal(q.total) })),
    orders: r.orders.map((o) => ({ ...o, total: toDecimal(o.total) })),
  };
}

// ── Hooks ───────────────────────────────────────────────────────────────────
export const useOrders = (query: ListQuery & { q?: string }) =>
  useQuery({ queryKey: ["sales", "orders", "list", query], queryFn: () => listOrders(query), placeholderData: keepPreviousData });
export const useOrder = (id: string | undefined) => useQuery({ queryKey: ["sales", "orders", "detail", id], queryFn: () => getOrder(id!), enabled: !!id });
export const useOrderSummary = (kind = "") => useQuery({ queryKey: ["sales", "orders", "summary", kind], queryFn: () => getOrderSummary(kind) });
export const useOrderStock = (id: string | undefined, enabled: boolean) =>
  useQuery({ queryKey: ["sales", "orders", "stock", id], queryFn: () => getOrderStock(id!), enabled: !!id && enabled });
export const useDeliveries = (query: ListQuery & { q?: string }) =>
  useQuery({ queryKey: ["sales", "deliveries", "list", query], queryFn: () => listDeliveries(query), placeholderData: keepPreviousData });
export const useDelivery = (id: string | undefined) => useQuery({ queryKey: ["sales", "deliveries", "detail", id], queryFn: () => getDelivery(id!), enabled: !!id });
export const useReturnable = (deliveryId: string | undefined) => useQuery({ queryKey: ["sales", "returnable", deliveryId], queryFn: () => getReturnable(deliveryId!), enabled: !!deliveryId });
export const useReturns = (query: ListQuery) => useQuery({ queryKey: ["sales", "returns", "list", query], queryFn: () => listReturns(query), placeholderData: keepPreviousData });
export const useCustomerOverview = (id: string | undefined) => useQuery({ queryKey: ["sales", "customer", id], queryFn: () => getCustomerOverview(id!), enabled: !!id });

/** Mutasi penjualan menggeser stok & dokumen lain — segarkan semuanya. */
function useSalesMutation<A, R>(fn: (args: A) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["sales"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}
export const useOrderAction = () => useSalesMutation(({ id, action, payload }: { id: string; action: "confirm" | "cancel" | "ready"; payload: object }) => orderAction(id, action, payload));
export const useCreateDelivery = () => useSalesMutation(createDelivery);
export const useDeliveryAction = () => useSalesMutation(({ id, action, payload }: { id: string; action: DeliveryAction; payload?: object }) => deliveryAction(id, action, payload));
export const useCreateReturn = () => useSalesMutation(createReturn);
export const useReturnAction = () => useSalesMutation(({ id, action, payload }: { id: string; action: "receive" | "cancel"; payload?: object }) => returnAction(id, action, payload));
export const useReplacementOrder = () => useSalesMutation(createReplacementOrder);
