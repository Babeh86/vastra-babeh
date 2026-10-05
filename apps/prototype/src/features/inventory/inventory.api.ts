/**
 * KONTRAK + CLIENT Inventory (baca). Stok qty per cabang × store; nilai selalu memakai satu
 * harga untuk semua cabang = harga Inventory perusahaan (`avgPrice`).
 *
 *   GET /inventory/items?q=&store=all|stock|fg|reject&branchId=&categoryId=&belowMin=1&idle=1&page=&pageSize=&sort=
 *        → InventoryItem[]  (+ meta.pagination)
 *   GET /inventory/items/{partId}  → InventoryDetail
 *   GET /inventory/summary?branchId=  → InventorySummary
 *   GET /inventory/stock?partId=&branchId=&store=  → Balance[]   (dipakai modul lain: Ready/Indent, MRP)
 *   GET /warehouse/movements?partId=&branchId=&type=&store=&from=&to=&q=&page=  → Movement[]
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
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
  totalQty: string;
  value: string;
  /** Cabang yang stoknya di bawah minimum. */
  belowMin: string[];
  lastMovementAt?: string;
};
export type InventoryItem = Omit<RawItem, "avgPrice" | "sellPrice" | "qty" | "totalQty" | "value"> & {
  avgPrice: Decimal;
  sellPrice?: Decimal;
  qty: Record<string, Decimal>;
  totalQty: Decimal;
  value: Decimal;
};

type RawBalance = { id: string; partId: string; branchId: string; store: Store; qty: string; lastMovementAt?: string };
export type Balance = Omit<RawBalance, "qty"> & { qty: Decimal };

type DocRef = { date: string; number: string; counterparty?: Counterparty } | null;
export type InventoryDetail = { item: InventoryItem; balances: Balance[]; firstIn: DocRef; lastOut: DocRef };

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
  totalQty: toDecimal(r.totalQty),
  value: toDecimal(r.value),
});
const mapBalance = (r: RawBalance): Balance => ({ ...r, qty: toDecimal(r.qty) });
export const mapMovement = (r: RawMovement): Movement => ({ ...r, qty: toDecimal(r.qty), unitCost: toDecimal(r.unitCost), value: toDecimal(r.value), balanceAfter: toDecimal(r.balanceAfter) });

export type ItemQuery = ListQuery & { q?: string };
export type MovementQuery = ListQuery & { q?: string };

export const listItems = (query: ItemQuery) => getPage("/inventory/items", query, mapItem);
export async function getItem(partId: string): Promise<InventoryDetail> {
  const raw = await client.get<{ item: RawItem; balances: RawBalance[]; firstIn: DocRef; lastOut: DocRef }>(`/inventory/items/${partId}`);
  return { ...raw, item: mapItem(raw.item), balances: raw.balances.map(mapBalance) };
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
        const byBranch = map.get(r.partId) ?? new Map<string, number>();
        byBranch.set(r.branchId, (byBranch.get(r.branchId) ?? 0) + Number(r.qty));
        map.set(r.partId, byBranch);
      }
      return map;
    },
    staleTime: 30_000,
  });
}
