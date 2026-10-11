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

// ── Tugas gudang & bon (003 revisi) ─────────────────────────────────────────
export type WarehouseTask = { id: string; kind: "picking" | "receipt" | "picking_slip" | "storage_slip"; number: string; label: string; branchId: string; href: string; count: number };
export const getWarehouseTasks = () => client.get<WarehouseTask[]>("/warehouse/tasks");
export const useWarehouseTasks = () => useQuery({ queryKey: ["warehouse", "tasks"], queryFn: getWarehouseTasks });

export type BonPengambilan = { id: string; number: string; woNumber: string; projectNumber: string; branchId: string; status: "submitted" | "approved" | "rejected"; lines: { partCode: string; partName: string; qty: string; unitCost?: string }[]; requestedBy: string; createdAt: string };
export type BonSimpan = { id: string; number: string; woNumber: string; projectNumber: string; branchId: string; store: "wip" | "fg"; status: "submitted" | "approved" | "received"; lines: { partCode: string; partName: string; qty: string; unitCost?: string }[]; createdAt: string };

export const listBonPengambilan = (status?: string) => client.get<BonPengambilan[]>(`/warehouse/bon-pengambilan${status ? `?status=${status}` : ""}`);
export const listBonSimpan = (status?: string) => client.get<BonSimpan[]>(`/warehouse/bon-simpan${status ? `?status=${status}` : ""}`);
export const bonPengambilanAction = (id: string, action: "approve" | "reject") => client.post<BonPengambilan>(`/warehouse/bon-pengambilan/${id}/${action}`, {});
export const bonSimpanReceive = (id: string) => client.post<BonSimpan>(`/warehouse/bon-simpan/${id}/receive`, {});

export const useBonPengambilan = (status?: string) => useQuery({ queryKey: ["warehouse", "bon-pengambilan", status ?? ""], queryFn: () => listBonPengambilan(status) });
export const useBonSimpan = (status?: string) => useQuery({ queryKey: ["warehouse", "bon-simpan", status ?? ""], queryFn: () => listBonSimpan(status) });
export function useBonPengambilanAction() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" }) => bonPengambilanAction(id, action), onSuccess: refresh });
}
export function useBonSimpanReceive() {
  const refresh = useInvalidateStock();
  return useMutation({ mutationFn: bonSimpanReceive, onSuccess: refresh });
}
