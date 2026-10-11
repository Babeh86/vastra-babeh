/**
 * KONTRAK + CLIENT Inventory (baca). Stok qty per cabang × store; nilai selalu memakai satu
 * harga untuk semua cabang = harga Inventory perusahaan (`avgPrice`).
 *
 *   GET /inventory/items?q=&store=all|stock|fg|reject&branchId=&categoryId=&belowMin=1&idle=1&page=&pageSize=&sort=
 *        → InventoryItem[]  (+ meta.pagination)
 *   GET /inventory/items/{partId}  → InventoryDetail
 *   GET /inventory/summary?branchId=  → InventorySummary
 *   GET /inventory/stock?partId=&branchId=&store=  → Balance[]   (dipakai modul lain: Ready/Indent, MRP)
 *   GET /inventory/reservations?partId=&branchId=  → Reservation[]  (reservasi stok per project, 007)
 *   POST /inventory/reservations  ReservationBody → 201 Reservation | 409 | 422
 *   POST /inventory/reservations/{id}/release       → 204
 *   GET /warehouse/movements?partId=&branchId=&type=&store=&from=&to=&q=&page=  → Movement[]
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toDecimal, type Decimal, type ListQuery } from "@ozwals/types";
import { client, getPage } from "@/core/api";

export type Store = "stock" | "wip" | "fg" | "reject";
export const STORES: Store[] = ["stock", "wip", "fg", "reject"];
export type StoreGroup = "all" | "stock" | "fg" | "reject";
export type MovementType =
  | "OPENING" | "PURCHASE_IN" | "SALES_OUT" | "RETURN_IN" | "PROD_ISSUE" | "PROD_RECEIPT"
  | "TRANSFER_OUT" | "TRANSFER_IN" | "ADJUST" | "MANUAL_IN" | "MANUAL_OUT" | "SCRAP";
export const MOVEMENT_TYPES: MovementType[] = ["OPENING", "PURCHASE_IN", "SALES_OUT", "RETURN_IN", "PROD_ISSUE", "PROD_RECEIPT", "TRANSFER_OUT", "TRANSFER_IN", "ADJUST", "MANUAL_IN", "MANUAL_OUT", "SCRAP"];

export type Counterparty = { kind: "customer" | "supplier" | "branch" | "production" | "other"; id?: string; name: string };

type RawItem = {
  partId: string;
  code: string;
  name: string;
  categoryId: string;
  uomId: string;
  avgPrice: string;
  sellPrice?: string;
  status: "aktif" | "nonaktif";
  /** branchId → qty untuk store yang diminta. */
  qty: Record<string, string>;
  /** branchId → qty tercadang (reservasi project). */
  reserved?: Record<string, string>;
  /** branchId → qty tersedia (qty − tercadang). */
  available?: Record<string, string>;
  totalQty: string;
  value: string;
  /** Cabang yang stoknya di bawah minimum. */
  belowMin: string[];
  lastMovementAt?: string;
};
export type InventoryItem = Omit<RawItem, "avgPrice" | "sellPrice" | "qty" | "reserved" | "available" | "totalQty" | "value"> & {
  avgPrice: Decimal;
  sellPrice?: Decimal;
  qty: Record<string, Decimal>;
  reserved: Record<string, Decimal>;
  available: Record<string, Decimal>;
  totalQty: Decimal;
  value: Decimal;
};

type RawBalance = { id: string; partId: string; branchId: string; store: Store; qty: string; reserved?: string; available?: string; lastMovementAt?: string };
export type Balance = Omit<RawBalance, "qty" | "reserved" | "available"> & { qty: Decimal; reserved: Decimal; available: Decimal };

type DocRef = { date: string; number: string; counterparty?: Counterparty } | null;

/** Reservasi stok per project (007). */
export type Reservation = { id: string; partId: string; branchId: string; store: Store; qty: Decimal; projectNumber: string; soId?: string; note?: string; createdAt: string };
export type ReservationBody = { partId: string; branchId: string; store?: Store; qty: string; projectNumber: string; soId?: string; note?: string };
type RawReservation = Omit<Reservation, "qty"> & { qty: string };
const mapReservation = (r: RawReservation): Reservation => ({ ...r, qty: toDecimal(r.qty) });

/** Lot barang jadi/setengah jadi terikat project, dinilai biaya produksi aktual (008). */
export type FgLot = { id: string; partId: string; branchId: string; store: Store; projectNumber: string; soId?: string; qty: Decimal; unitCost: Decimal; createdAt: string };
type RawFgLot = Omit<FgLot, "qty" | "unitCost"> & { qty: string; unitCost: string };
const mapFgLot = (r: RawFgLot): FgLot => ({ ...r, qty: toDecimal(r.qty), unitCost: toDecimal(r.unitCost) });

export type InventoryDetail = { item: InventoryItem; balances: Balance[]; reservations: Reservation[]; fgLots: FgLot[]; firstIn: DocRef; lastOut: DocRef };

type RawSummary = { stockValue: string; belowMinCount: number; idleCount: number; openTransfers: number };
export type InventorySummary = Omit<RawSummary, "stockValue"> & { stockValue: Decimal };

type RawMovement = {
  id: string;
  number: string;
  date: string;
  type: MovementType;
  partId: string;
  branchId: string;
  store: Store;
  qty: string;
  unitCost: string;
  value: string;
  balanceAfter: string;
  refType?: string;
  refNumber?: string;
  counterparty?: Counterparty;
  userId: string;
  userName: string;
  note?: string;
};
export type Movement = Omit<RawMovement, "qty" | "unitCost" | "value" | "balanceAfter"> & { qty: Decimal; unitCost: Decimal; value: Decimal; balanceAfter: Decimal };

const mapItem = (r: RawItem): InventoryItem => ({
  ...r,
  avgPrice: toDecimal(r.avgPrice),
  sellPrice: r.sellPrice ? toDecimal(r.sellPrice) : undefined,
  qty: Object.fromEntries(Object.entries(r.qty).map(([k, v]) => [k, toDecimal(v)])),
  reserved: Object.fromEntries(Object.entries(r.reserved ?? {}).map(([k, v]) => [k, toDecimal(v)])),
  available: Object.fromEntries(Object.entries(r.available ?? {}).map(([k, v]) => [k, toDecimal(v)])),
  totalQty: toDecimal(r.totalQty),
  value: toDecimal(r.value),
});
const mapBalance = (r: RawBalance): Balance => ({ ...r, qty: toDecimal(r.qty), reserved: toDecimal(r.reserved ?? "0"), available: toDecimal(r.available ?? r.qty) });
export const mapMovement = (r: RawMovement): Movement => ({ ...r, qty: toDecimal(r.qty), unitCost: toDecimal(r.unitCost), value: toDecimal(r.value), balanceAfter: toDecimal(r.balanceAfter) });

export type ItemQuery = ListQuery & { q?: string };
export type MovementQuery = ListQuery & { q?: string };

export const listItems = (query: ItemQuery) => getPage("/inventory/items", query, mapItem);
export async function getItem(partId: string): Promise<InventoryDetail> {
  const raw = await client.get<{ item: RawItem; balances: RawBalance[]; reservations: RawReservation[]; fgLots: RawFgLot[]; firstIn: DocRef; lastOut: DocRef }>(`/inventory/items/${partId}`);
  return { ...raw, item: mapItem(raw.item), balances: raw.balances.map(mapBalance), reservations: (raw.reservations ?? []).map(mapReservation), fgLots: (raw.fgLots ?? []).map(mapFgLot) };
}
export async function getSummary(branchId?: string): Promise<InventorySummary> {
  const raw = await client.get<RawSummary>(`/inventory/summary${branchId ? `?branchId=${branchId}` : ""}`);
  return { ...raw, stockValue: toDecimal(raw.stockValue) };
}
export const listMovements = (query: MovementQuery) => getPage("/warehouse/movements", query, mapMovement);

export const inventoryKeys = { all: ["inventory"] as const };

export const useItems = (query: ItemQuery) =>
  useQuery({ queryKey: [...inventoryKeys.all, "items", query], queryFn: () => listItems(query), placeholderData: keepPreviousData });
export const useItem = (partId: string | undefined) =>
  useQuery({ queryKey: [...inventoryKeys.all, "item", partId], queryFn: () => getItem(partId!), enabled: !!partId });
export const useSummary = (branchId?: string) =>
  useQuery({ queryKey: [...inventoryKeys.all, "summary", branchId ?? ""], queryFn: () => getSummary(branchId) });
export const useMovements = (query: MovementQuery) =>
  useQuery({ queryKey: [...inventoryKeys.all, "movements", query], queryFn: () => listMovements(query), placeholderData: keepPreviousData });

/** Saldo per part untuk satu cabang + gudang → peta partId → qty (dipakai form gudang). */
export function useStockMap(branchId: string | undefined, store: Store | undefined) {
  return useQuery({
    queryKey: [...inventoryKeys.all, "stock", branchId, store],
    queryFn: async () => {
      const rows = await client.get<RawBalance[]>(`/inventory/stock?branchId=${branchId}&store=${store}`);
      return new Map(rows.map((r) => [r.partId, toDecimal(r.qty)]));
    },
    enabled: !!branchId && !!store,
  });
}

/** Qty siap jual (stock + fg) per part per cabang — untuk keterangan Ready/Indent di penawaran. */
export function useSellableStock() {
  return useQuery({
    queryKey: [...inventoryKeys.all, "stock", "sellable"],
    queryFn: async () => {
      const rows = await client.get<RawBalance[]>("/inventory/stock");
      const map = new Map<string, Map<string, number>>();
      for (const r of rows) {
        if (r.store !== "stock" && r.store !== "fg") continue;
        // Tersedia = qty − tercadang (reservasi project tidak bisa dijual ke order lain).
        const free = Number(r.available ?? r.qty);
        const byBranch = map.get(r.partId) ?? new Map<string, number>();
        byBranch.set(r.branchId, (byBranch.get(r.branchId) ?? 0) + free);
        map.set(r.partId, byBranch);
      }
      return map;
    },
    staleTime: 30_000,
  });
}

// ── Reservasi stok per project (007) ────────────────────────────────────────
export async function listReservations(q: { partId?: string; branchId?: string } = {}) {
  const params = new URLSearchParams();
  if (q.partId) params.set("partId", q.partId);
  if (q.branchId) params.set("branchId", q.branchId);
  const qs = params.toString();
  const rows = await client.get<RawReservation[]>(`/inventory/reservations${qs ? `?${qs}` : ""}`);
  return rows.map(mapReservation);
}
export const createReservation = async (body: ReservationBody) => mapReservation(await client.post<RawReservation>("/inventory/reservations", body));
export const releaseReservation = (id: string) => client.post<void>(`/inventory/reservations/${id}/release`, {});

export const useReservations = (q: { partId?: string; branchId?: string } = {}) =>
  useQuery({ queryKey: [...inventoryKeys.all, "reservations", q], queryFn: () => listReservations(q) });

export function useCreateReservation() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: createReservation, onSuccess: () => void qc.invalidateQueries({ queryKey: inventoryKeys.all }) });
}
export function useReleaseReservation() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: releaseReservation, onSuccess: () => void qc.invalidateQueries({ queryKey: inventoryKeys.all }) });
}
