/**
 * KONTRAK + CLIENT Purchase (009).
 *
 *   GET  /purchase/summary                     → { openRequests, pendingApproval, openPo, overdue }
 *   GET  /purchase/requests?status=&q=         → PurchaseRequest[]
 *   GET  /purchase/requests/{id}               → PurchaseRequest (+ perbandingan penawaran + riwayat harga)
 *   GET  /purchase/orders?status=&q=           → PurchaseOrder[]
 *   GET  /purchase/orders/{id}                 → PurchaseOrder
 *   POST /purchase/orders/{id}/approve         → PurchaseOrder (Purchasing Manager)
 *   GET  /purchase/receipts?q=                 → GoodsReceipt[]
 *
 * Proses pembelian di pusat; barang diterima di gudang tujuan request.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client, getPage } from "@/core/api";
import type { ListQuery } from "@ozwals/types";

export const REQUEST_STATUSES = ["waiting", "on_process", "negotiation", "done"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PO_STATUSES = [
  "created",
  "waiting_approval",
  "approved",
  "sent",
  "partial",
  "received",
  "closed",
] as const;
export type PoStatus = (typeof PO_STATUSES)[number];

export type VendorQuote = {
  vendorId: string;
  vendorName: string;
  unitPrice: string;
  totalPrice: string;
  leadTimeDays: number;
  paymentTermDays: number;
  isCheapest: boolean;
  isFastest: boolean;
};

export type PriceHistoryPoint = {
  date: string;
  vendorName: string;
  poNumber: string;
  unitPrice: string;
  qty: string;
};

export type PurchaseLine = {
  id: string;
  partCode: string;
  partName: string;
  uom: string;
  qty: string;
  unitPrice: string;
  total: string;
};

export type PurchaseRequest = {
  id: string;
  number: string;
  origin: "ppic" | "branch" | "manual";
  originLabel: string;
  destinationLabel: string;
  /** Cabang gudang tujuan (penerimaan di gudang peminta). */
  destinationBranchId?: string;
  neededBy: string;
  status: RequestStatus;
  lines: PurchaseLine[];
  quotes: VendorQuote[];
  priceHistory: PriceHistoryPoint[];
  recommendedVendorId?: string;
};

export type PurchaseOrder = {
  id: string;
  /** Permintaan asal bila PO dibuat dari terminal penawaran. */
  requestId?: string;
  requestNumber?: string;
  number: string;
  vendorName: string;
  /** Data vendor yang disalin dari master saat PO dibuat (agar surat tidak berubah diam-diam). */
  vendor?: { address?: string; city?: string; phone?: string; email?: string; contactName?: string; npwp?: string; paymentTermDays?: number };
  /** Jatuh tempo pembayaran = tanggal PO + termin vendor. */
  dueDate?: string;
  sentAt?: string;
  sentBy?: string;
  closedAt?: string;
  closedBy?: string;
  closeReason?: string;
  status: PoStatus;
  orderDate: string;
  expectedDate: string;
  destinationLabel: string;
  /** Cabang gudang tujuan (penerimaan di gudang peminta, 003/009). */
  destinationBranchId?: string;
  total: string;
  lines: PurchaseLine[];
};

export type GoodsReceipt = {
  id: string;
  number: string;
  poNumber: string;
  vendorName: string;
  destinationBranchId?: string;
  receivedAt: string;
  status: "all" | "partial";
  lines: { id: string; partCode?: string; partName: string; ordered: string; received: string; reject: string }[];
};

export type PurchaseSummary = {
  openRequests: number;
  pendingApproval: number;
  openPo: number;
  overdue: number;
};

export const getPurchaseSummary = () => client.get<PurchaseSummary>("/purchase/summary");
export const usePurchaseSummary = () =>
  useQuery({ queryKey: ["purchase", "summary"], queryFn: getPurchaseSummary });

export async function listPurchaseRequests(query: ListQuery & { q?: string } = {}) {
  return getPage<PurchaseRequest, PurchaseRequest>("/purchase/requests", query, (r) => r);
}
export const usePurchaseRequests = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["purchase", "requests", query],
    queryFn: () => listPurchaseRequests(query),
    placeholderData: keepPreviousData,
  });

export const getPurchaseRequest = (id: string) =>
  client.get<PurchaseRequest>(`/purchase/requests/${id}`);
export const usePurchaseRequest = (id: string | undefined) =>
  useQuery({
    queryKey: ["purchase", "requests", "detail", id],
    queryFn: () => getPurchaseRequest(id!),
    enabled: !!id,
  });

export const getPurchaseOrder = (id: string) => client.get<PurchaseOrder>(`/purchase/orders/${id}`);
export const usePurchaseOrder = (id: string | undefined) =>
  useQuery({ queryKey: ["purchase", "orders", "detail", id], queryFn: () => getPurchaseOrder(id!), enabled: !!id });

export async function listPurchaseOrders(query: ListQuery & { q?: string } = {}) {
  return getPage<PurchaseOrder, PurchaseOrder>("/purchase/orders", query, (r) => r);
}
export const usePurchaseOrders = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["purchase", "orders", query],
    queryFn: () => listPurchaseOrders(query),
    placeholderData: keepPreviousData,
  });

export const sendPurchaseOrder = (id: string) => client.post<PurchaseOrder>(`/purchase/orders/${id}/send`, {});
export const closePurchaseOrder = (id: string, reason?: string) => client.post<PurchaseOrder>(`/purchase/orders/${id}/close`, { reason });
export function useSendPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sendPurchaseOrder,
    onSuccess: (po) => {
      qc.setQueryData(["purchase", "orders", "detail", po.id], po);
      void qc.invalidateQueries({ queryKey: ["purchase"] });
    },
  });
}
export function useClosePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => closePurchaseOrder(id, reason),
    onSuccess: (po) => {
      qc.setQueryData(["purchase", "orders", "detail", po.id], po);
      void qc.invalidateQueries({ queryKey: ["purchase"] });
      void qc.invalidateQueries({ queryKey: ["accounting"] });
    },
  });
}

export const approvePurchaseOrder = (id: string) =>
  client.post<PurchaseOrder>(`/purchase/orders/${id}/approve`, {});
export function useApprovePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: approvePurchaseOrder,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["purchase"] }),
  });
}

export async function listGoodsReceipts(query: ListQuery & { q?: string } = {}) {
  return getPage<GoodsReceipt, GoodsReceipt>("/purchase/receipts", query, (r) => r);
}
export const useGoodsReceipts = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["purchase", "receipts", query],
    queryFn: () => listGoodsReceipts(query),
    placeholderData: keepPreviousData,
  });

/** Goods Receipt: Warehouse gudang tujuan mencatat penerimaan per PO (003 revisi). */
export type GoodsReceiptBody = { poId: string; receivedAt?: string; lines: { partCode?: string; qtyGood: string; qtyReject: string; rejectReason?: string }[] };
export const createGoodsReceipt = (body: GoodsReceiptBody) => client.post<GoodsReceipt>("/purchase/receipts", body);
export function useCreateGoodsReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createGoodsReceipt,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["purchase"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}
