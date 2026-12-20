/**
 * KONTRAK + CLIENT Gudang (tulis): barang masuk/keluar, transfer, stock opname.
 *
 *   POST /warehouse/movements   MovementBody → 201 Movement[] | 409 insufficient_stock | 422 fieldErrors
 *   GET  /warehouse/transfers?direction=in|out&status=&q=&page=   → Transfer[]
 *   GET  /warehouse/transfers/counts → { incoming, outgoing }  (menunggu aksi cabang user)
 *   GET  /warehouse/transfers/{id}   POST /warehouse/transfers  TransferBody → 201
 *   POST /warehouse/transfers/{id}/approve | receive              → Transfer | 403 | 409
 *   POST /warehouse/transfers/{id}/cancel  { reason }             → Transfer | 422
 *   GET  /warehouse/opnames?status=&branchId=&page=   GET /warehouse/opnames/{id}
 *   POST /warehouse/opnames  OpnameBody → 201 (Draft + snapshot) | 409 opname_open
 *   PUT  /warehouse/opnames/{id}/counts  [{ partId, countedQty, note }]
 *   POST /warehouse/opnames/{id}/start | review | reopen | post | cancel
 *
 * Penerimaan barang pembelian di gudang peminta: barang masuk dari supplier boleh di cabang mana pun.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toDecimal, type Decimal, type ListQuery } from "@ozwals/types";
import { client, getPage } from "@/core/api";
import { inventoryKeys, mapMovement, type Counterparty, type Movement, type Store } from "@/features/inventory/inventory.api";

// ── Barang masuk / keluar ───────────────────────────────────────────────────
export type MovementBody = {
  direction: "in" | "out";
  branchId: string;
  store: Store;
  date?: string;
  counterparty: Counterparty;
  note?: string;
  lines: { partId: string; qty: string; unitCost?: string }[];
};

export async function createMovement(body: MovementBody): Promise<Movement[]> {
  const raw = await client.post<Parameters<typeof mapMovement>[0][]>("/warehouse/movements", body);
  return raw.map(mapMovement);
}

// ── Transfer ────────────────────────────────────────────────────────────────
export type TransferStatus = "requested" | "in_transit" | "received" | "cancelled";
export type Stamp = { userId: string; userName: string; at: string };
type RawTransfer = {
  id: string;
  number: string;
  fromBranchId: string;
  toBranchId: string;
  status: TransferStatus;
  lines: { partId: string; qty: string }[];
  note?: string;
  requested: Stamp;
  approved?: Stamp;
  received?: Stamp;
  cancelled?: Stamp & { reason: string };
  createdAt: string;
};
export type Transfer = Omit<RawTransfer, "lines"> & { lines: { partId: string; qty: Decimal }[] };
export type TransferBody = { fromBranchId: string; toBranchId: string; note?: string; lines: { partId: string; qty: string }[] };
const mapTransfer = (r: RawTransfer): Transfer => ({ ...r, lines: r.lines.map((l) => ({ ...l, qty: toDecimal(l.qty) })) });

export const listTransfers = (query: ListQuery & { q?: string }) => getPage("/warehouse/transfers", query, mapTransfer);
export const getTransferCounts = () => client.get<{ incoming: number; outgoing: number }>("/warehouse/transfers/counts");
export const createTransfer = async (body: TransferBody) => mapTransfer(await client.post<RawTransfer>("/warehouse/transfers", body));
export const transferAction = async (id: string, action: "approve" | "receive" | "cancel", reason?: string) =>
  mapTransfer(await client.post<RawTransfer>(`/warehouse/transfers/${id}/${action}`, action === "cancel" ? { reason } : {}));

// ── Opname ──────────────────────────────────────────────────────────────────
export type OpnameStatus = "draft" | "counting" | "review" | "posted" | "cancelled";
type RawOpname = {
  id: string;
  number: string;
  branchId: string;
  store: Store;
  categoryId?: string;
  locationName?: string;
  status: OpnameStatus;
  lines: { partId: string; systemQty: string; countedQty: string | null; note?: string }[];
  snapshotAt: string;
  created: Stamp;
  posted?: Stamp;
  adjustments?: { partId: string; qty: string; value: string }[];
  movedSinceSnapshot: string[];
  createdAt: string;
};
export type OpnameLine = { partId: string; systemQty: Decimal; countedQty: Decimal | null; note?: string };
export type Opname = Omit<RawOpname, "lines" | "adjustments"> & {
  lines: OpnameLine[];
  adjustments?: { partId: string; qty: Decimal; value: Decimal }[];
};
export type OpnameBody = { branchId: string; store: Store; categoryId?: string; locationName?: string };
const mapOpname = (r: RawOpname): Opname => ({
  ...r,
  lines: r.lines.map((l) => ({ ...l, systemQty: toDecimal(l.systemQty), countedQty: l.countedQty === null ? null : toDecimal(l.countedQty) })),
  adjustments: r.adjustments?.map((a) => ({ ...a, qty: toDecimal(a.qty), value: toDecimal(a.value) })),
});

export const listOpnames = (query: ListQuery) => getPage("/warehouse/opnames", query, mapOpname);
export const getOpname = async (id: string) => mapOpname(await client.get<RawOpname>(`/warehouse/opnames/${id}`));
export const createOpname = async (body: OpnameBody) => mapOpname(await client.post<RawOpname>("/warehouse/opnames", body));
export const saveCounts = async (id: string, counts: { partId: string; countedQty: string | null; note?: string }[]) =>
  mapOpname(await client.put<RawOpname>(`/warehouse/opnames/${id}/counts`, counts));
export const opnameAction = async (id: string, action: "start" | "review" | "reopen" | "post" | "cancel") =>
  mapOpname(await client.post<RawOpname>(`/warehouse/opnames/${id}/${action}`, {}));

// ── Hooks ───────────────────────────────────────────────────────────────────
const keys = { transfers: ["warehouse", "transfers"] as const, opnames: ["warehouse", "opnames"] as const };

/** Setiap tulis gudang menggeser saldo — segarkan semua query stok. */
function useInvalidateStock() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: inventoryKeys.all });
    void qc.invalidateQueries({ queryKey: ["warehouse"] });
    void qc.invalidateQueries({ queryKey: ["master-parts"] });
  };
}

export function useCreateMovement() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: createMovement, onSuccess: refresh });
}

export const useTransfers = (query: ListQuery & { q?: string }) =>
  useQuery({ queryKey: [...keys.transfers, query], queryFn: () => listTransfers(query), placeholderData: keepPreviousData });
export const useTransferCounts = () => useQuery({ queryKey: [...keys.transfers, "counts"], queryFn: getTransferCounts });
export function useCreateTransfer() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: createTransfer, onSuccess: refresh });
}
export function useTransferAction() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: ({ id, action, reason }: { id: string; action: "approve" | "receive" | "cancel"; reason?: string }) => transferAction(id, action, reason), onSuccess: refresh });
}

export const useOpnames = (query: ListQuery) =>
  useQuery({ queryKey: [...keys.opnames, query], queryFn: () => listOpnames(query), placeholderData: keepPreviousData });
export const useOpname = (id: string | undefined) => useQuery({ queryKey: [...keys.opnames, "detail", id], queryFn: () => getOpname(id!), enabled: !!id });
export function useCreateOpname() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: createOpname, onSuccess: refresh });
}
export function useSaveCounts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, counts }: { id: string; counts: Parameters<typeof saveCounts>[1] }) => saveCounts(id, counts),
    onSuccess: (data) => qc.setQueryData([...keys.opnames, "detail", data.id], data),
  });
}
export function useOpnameAction() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: ({ id, action }: { id: string; action: Parameters<typeof opnameAction>[1] }) => opnameAction(id, action), onSuccess: refresh });
}

// ── Tugas gudang & bon (003 revisi, 013) ────────────────────────────────────
export type TaskPriority = "normal" | "high" | "urgent";
export type WarehouseTask = {
  id: string;
  kind: "picking" | "receipt" | "picking_slip" | "storage_slip";
  number: string;
  label: string;
  branchId: string;
  href: string;
  count: number;
  /** Tanggal acuan filter rentang. */
  at: string;
  assignee?: string;
  priority: TaskPriority;
  note?: string;
};
export type TaskSummary = { picking: number; receipt: number; picking_slip: number; storage_slip: number };
export type TaskHistoryRow = {
  id: string;
  refId: string;
  kind: WarehouseTask["kind"];
  number: string;
  label: string;
  branchId: string;
  result: "picked" | "received" | "returned" | "approved" | "rejected" | "gr_approved" | "gr_replacement";
  actor: string;
  at: string;
  href: string;
};
export type TaskQuery = { q?: string; kind?: string; branchId?: string; from?: string; to?: string };

const taskQuery = (query: TaskQuery = {}) => {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.kind) params.set("filter[kind]", query.kind);
  if (query.branchId) params.set("filter[branchId]", query.branchId);
  if (query.from) params.set("filter[from]", query.from);
  if (query.to) params.set("filter[to]", query.to);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

export const getWarehouseTasks = (query: TaskQuery = {}) => client.get<WarehouseTask[]>(`/warehouse/tasks${taskQuery(query)}`);
export const useWarehouseTasks = (query: TaskQuery = {}) =>
  useQuery({ queryKey: ["warehouse", "tasks", query], queryFn: () => getWarehouseTasks(query), placeholderData: keepPreviousData });
export const getTaskSummary = () => client.get<TaskSummary>("/warehouse/tasks/summary");
export const useTaskSummary = () => useQuery({ queryKey: ["warehouse", "tasks", "summary"], queryFn: getTaskSummary });
export const getTaskHistory = (from?: string, to?: string) => {
  const params = new URLSearchParams();
  if (from) params.set("filter[from]", from);
  if (to) params.set("filter[to]", to);
  const qs = params.toString();
  return client.get<TaskHistoryRow[]>(`/warehouse/tasks/history${qs ? `?${qs}` : ""}`);
};
export const useTaskHistory = (from?: string, to?: string) =>
  useQuery({ queryKey: ["warehouse", "tasks", "history", from ?? "", to ?? ""], queryFn: () => getTaskHistory(from, to) });
export const saveTaskMeta = (taskId: string, body: { assignee?: string; priority: TaskPriority; note?: string }) =>
  client.put<{ id: string; taskId: string; assignee?: string; priority: TaskPriority; note?: string }>(`/warehouse/tasks/${taskId}/meta`, body);
export function useSaveTaskMeta() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ taskId, body }: { taskId: string; body: { assignee?: string; priority: TaskPriority; note?: string } }) => saveTaskMeta(taskId, body), onSuccess: () => void qc.invalidateQueries({ queryKey: ["warehouse", "tasks"] }) });
}

export type BonProof = { name: string; size: number; type: string };
export type BonLine = {
  partCode: string;
  partName: string;
  qty: string;
  uom?: string;
  unitCost?: string;
  /** 013: qty yang disetujui gudang (boleh < diminta). */
  approvedQty?: string;
  /** WIP: qty yang benar-benar dikeluarkan gudang. */
  issuedQty?: string;
};
export type MaterialReturnLine = { partCode: string; partName: string; qty: string; uom?: string };
export type MaterialReturn = { id: string; number: string; bonId: string; bonNumber: string; woNumber: string; projectNumber: string; branchId: string; status: "submitted" | "received" | "cancelled"; lines: MaterialReturnLine[]; note?: string; requestedBy: string; receivedAt?: string; receivedBy?: string; cancel?: { reason: string; by: string; at: string }; createdAt: string };
export type BonPengambilan = {
  id: string;
  number: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  status: "submitted" | "approved" | "rejected" | "cancelled";
  lines: BonLine[];
  requestedBy: string;
  rejectedReason?: string;
  approvedBy?: string;
  approvedAt?: string;
  partialReason?: string;
  receiverName?: string;
  proof?: BonProof[];
  note?: string;
  /** WIP: status batal + saat barang dikeluarkan gudang + retur sisa bahan. */
  issuedAt?: string;
  issuedBy?: string;
  cancel?: { reason: string; by: string; at: string };
  returns?: MaterialReturn[];
  createdAt: string;
};
export type BonSimpan = {
  id: string;
  number: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  store: "wip" | "fg";
  status: "submitted" | "approved" | "received";
  lines: BonLine[];
  receivedBy?: string;
  receivedAt?: string;
  createdAt: string;
};

export const listBonPengambilan = (status?: string) => client.get<BonPengambilan[]>(`/warehouse/bon-pengambilan${status ? `?status=${status}` : ""}`);
export const listBonSimpan = (status?: string) => client.get<BonSimpan[]>(`/warehouse/bon-simpan${status ? `?status=${status}` : ""}`);
export const getBonSimpan = (id: string) => client.get<BonSimpan>(`/warehouse/bon-simpan/${id}`);
export const useBonSimpanDetail = (id: string | undefined) =>
  useQuery({ queryKey: ["warehouse", "bon-simpan", "detail", id], queryFn: () => getBonSimpan(id!), enabled: !!id });

export const approveBonPengambilan = (id: string, body: { lines: { partCode: string; qty: string }[]; reason?: string; receiverName: string; proof?: BonProof[]; note?: string }) =>
  client.post<BonPengambilan>(`/warehouse/bon-pengambilan/${id}/approve`, body);
export const rejectBonPengambilan = (id: string, reason: string) => client.post<BonPengambilan>(`/warehouse/bon-pengambilan/${id}/reject`, { reason });
export const bonSimpanReceive = (id: string) => client.post<BonSimpan>(`/warehouse/bon-simpan/${id}/receive`, {});

export const useBonPengambilan = (status?: string) => useQuery({ queryKey: ["warehouse", "bon-pengambilan", status ?? ""], queryFn: () => listBonPengambilan(status) });
export const useBonSimpan = (status?: string) => useQuery({ queryKey: ["warehouse", "bon-simpan", status ?? ""], queryFn: () => listBonSimpan(status) });
export function useBonPengambilanAction() {
  const refresh = useInvalidateStock();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, body }: { id: string; action: "approve" | "reject"; body?: Parameters<typeof approveBonPengambilan>[1] | string }) =>
      action === "approve" ? approveBonPengambilan(id, body as Parameters<typeof approveBonPengambilan>[1]) : rejectBonPengambilan(id, String(body ?? "")),
    onSuccess: () => {
      refresh();
      void qc.invalidateQueries({ queryKey: ["warehouse", "tasks"] });
    },
  });
}
export const getBonPengambilan = (id: string) => client.get<BonPengambilan>(`/warehouse/bon-pengambilan/${id}`);
export const useBonPengambilanDetail = (id: string | undefined) =>
  useQuery({ queryKey: ["warehouse", "bon-pengambilan", "detail", id], queryFn: () => getBonPengambilan(id!), enabled: !!id });
export const receiveMaterialReturn = (id: string) => client.post<MaterialReturn>(`/ppic/returns/${id}/receive`, {});
export function useReceiveMaterialReturn() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: receiveMaterialReturn, onSuccess: refresh });
}

// ── Retur reject ke vendor (003 revisi) ─────────────────────────────────────
export type VendorReturnLine = { partCode: string; partName: string; uom?: string; qtyRejected: string; qty: string };
export type VendorReturn = {
  id: string;
  number: string;
  grId: string;
  grNumber: string;
  poNumber: string;
  vendorName: string;
  branchId: string;
  status: "draft" | "sent";
  lines: VendorReturnLine[];
  note?: string;
  createdBy: string;
  createdAt: string;
  sentAt?: string;
  sentBy?: string;
};
export type VendorReturnBody = { grId?: string; lines?: { partCode: string; qty: string }[]; note?: string };

export const listVendorReturns = (query: ListQuery & { q?: string } = {}) =>
  getPage<VendorReturn, VendorReturn>("/warehouse/vendor-returns", query, (r) => r);
export const getVendorReturn = (id: string) => client.get<VendorReturn>(`/warehouse/vendor-returns/${id}`);
export const createVendorReturn = (body: VendorReturnBody) => client.post<VendorReturn>("/warehouse/vendor-returns", body);
export const updateVendorReturn = (id: string, body: VendorReturnBody) => client.put<VendorReturn>(`/warehouse/vendor-returns/${id}`, body);
export const sendVendorReturn = (id: string) => client.post<VendorReturn>(`/warehouse/vendor-returns/${id}/send`, {});
export const deleteVendorReturn = (id: string) => client.delete<void>(`/warehouse/vendor-returns/${id}`);

export const useVendorReturns = (query: ListQuery & { q?: string } = {}) =>
  useQuery({ queryKey: ["warehouse", "vendor-returns", query], queryFn: () => listVendorReturns(query), placeholderData: keepPreviousData });
export const useVendorReturn = (id: string | undefined) =>
  useQuery({ queryKey: ["warehouse", "vendor-returns", "detail", id], queryFn: () => getVendorReturn(id!), enabled: !!id });
export function useVendorReturnMutation() {
  const refresh = useInvalidateStock();
  return useMutation<VendorReturn | void, Error, { id?: string; body?: VendorReturnBody; action?: "send" | "delete" }>({
    mutationFn: (input) => {
      if (input.action === "send") return sendVendorReturn(input.id!);
      if (input.action === "delete") return deleteVendorReturn(input.id!);
      return input.id ? updateVendorReturn(input.id, input.body!) : createVendorReturn(input.body!);
    },
    onSuccess: refresh,
  });
}
export function useBonSimpanReceive() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: bonSimpanReceive, onSuccess: refresh });
}
