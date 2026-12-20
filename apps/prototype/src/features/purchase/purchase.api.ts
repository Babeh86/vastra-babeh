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
  /** Termin pembayaran (hari) dari penawaran terpilih; dipakai untuk jatuh tempo AP (012). */
  paymentTermDays: number;
  total: string;
  lines: PurchaseLine[];
};

/** GR (012): pending = menunggu keputusan Purchasing; approved = stok masuk; replacement = minta ganti. */
export type GoodsReceiptStatus = "pending" | "approved" | "replacement";
/**
 * Hasil penerimaan yang ditentukan Gudang saat mencatat (012):
 * complete = diterima seluruhnya · reject = ada barang reject · shortage = ada kekurangan.
 */
export type GoodsReceiptCondition = "complete" | "reject" | "shortage";
export type ReplacementAction = "ship_shortage" | "replace_reject";
export type ReceiptDocument = { name: string; size: number; type: string };
export type GoodsReceipt = {
  id: string;
  number: string;
  poId: string;
  poNumber: string;
  vendorName: string;
  destinationBranchId?: string;
  receivedAt: string;
  status: GoodsReceiptStatus;
  /** Ditentukan Gudang dari qty yang dicatat (lihat `conditionOf`). */
  condition: GoodsReceiptCondition;
  /** Pengirim / pengantar barang dari vendor (nama driver, ekspedisi, atau nomor kendaraan). */
  sender?: string;
  /** Dokumentasi: surat jalan, foto barang reject, bukti terima. Hanya metadata (demo tanpa backend). */
  documents: ReceiptDocument[];
  recordedBy: string;
  decidedBy?: string;
  replacement?: { actions: ReplacementAction[]; dueDate: string; reason: string };
  lines: {
    id: string;
    partCode?: string;
    partName: string;
    ordered: string;
    /** Qty baik (diterima). */
    received: string;
    reject: string;
    rejectReason?: string;
  }[];
};

/** Hasil penerimaan dari qty: ada kurang → shortage; ada reject → reject; selain itu complete. */
export function conditionOf(lines: { ordered: string; received: string; reject: string }[]): GoodsReceiptCondition {
  const shortage = lines.some((l) => Number(l.ordered) - Number(l.received) - Number(l.reject) > 0);
  if (shortage) return "shortage";
  return lines.some((l) => Number(l.reject) > 0) ? "reject" : "complete";
}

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

export const getGoodsReceipt = (id: string) => client.get<GoodsReceipt>(`/purchase/receipts/${id}`);
export const useGoodsReceipt = (id: string | undefined) =>
  useQuery({
    queryKey: ["purchase", "receipts", "detail", id],
    queryFn: () => getGoodsReceipt(id!),
    enabled: !!id,
  });

/** Catat GR (012): Warehouse gudang tujuan. Belum mengubah stok; menunggu keputusan Purchasing. */
export type GoodsReceiptBody = {
  poId: string;
  receivedAt?: string;
  sender?: string;
  documents?: ReceiptDocument[];
  lines: { partCode?: string; qtyGood: string; qtyReject: string; rejectReason?: string }[];
};
export const createGoodsReceipt = (body: GoodsReceiptBody) => client.post<GoodsReceipt>("/purchase/receipts", body);
export function useCreateGoodsReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createGoodsReceipt,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["purchase"] }),
  });
}

/** Keputusan Purchasing atas GR (012): setujui → stok + draft AP; minta ganti → PO tetap terbuka. */
export const approveGoodsReceipt = (id: string) => client.post<GoodsReceipt>(`/purchase/receipts/${id}/approve`, {});
export const requestReplacement = (id: string, body: { actions: ReplacementAction[]; dueDate: string; reason: string }) =>
  client.post<GoodsReceipt>(`/purchase/receipts/${id}/request-replacement`, body);
export function useGoodsReceiptDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, body }: { id: string; action: "approve" | "replacement"; body?: { actions: ReplacementAction[]; dueDate: string; reason: string } }) =>
      action === "approve" ? approveGoodsReceipt(id) : requestReplacement(id, body!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["purchase"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["accounting"] });
    },
  });
}
