/**
 * Koleksi gudang (saldo, mutasi, transfer, opname) + `post()` runtime yang menulis ke koleksi.
 * Seed keempat koleksi dibangun sekali oleh `buildSeed()` (riwayat 90 hari lewat aturan yang
 * sama), lalu dibagi ke masing-masing koleksi.
 */
import { createCollection, type Say } from "@ozwals/mock-server";
import { compareDecimal, roundDecimal, sumDecimals } from "@ozwals/utils";
import { parts } from "../master/parts.mock";
import { postTo, type Actor, type BalanceRow, type LedgerStore, type MovementRow, type PostInput, type Store } from "./ledger";
import { buildSeed, type SeedResult } from "./seed";

export type TransferStatus = "requested" | "in_transit" | "received" | "cancelled";
export type Stamp = { userId: string; userName: string; at: string };
export type TransferRow = {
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

export type OpnameStatus = "draft" | "counting" | "review" | "posted" | "cancelled";
export type OpnameLine = { partId: string; systemQty: string; countedQty: string | null; note?: string };
export type OpnameRow = {
  id: string;
  number: string;
  branchId: string;
  store: Store;
  categoryId?: string;
  locationName?: string;
  status: OpnameStatus;
  lines: OpnameLine[];
  snapshotAt: string;
  created: Stamp;
  posted?: Stamp;
  /** Selisih yang diposting (fisik − sistem saat posting). */
  adjustments?: { partId: string; qty: string; value: string }[];
  createdAt: string;
};

// Seed dibangun sekali per reset: koleksi pertama yang di-seed memicu `buildSeed()`, sisanya
// mengambil potongan miliknya. Urutan pembuatan koleksi = urutan reset.
let seeded: SeedResult | null = null;
const fresh = () => (seeded = buildSeed());
const take = () => seeded ?? fresh();

export const balances = createCollection<BalanceRow>("inv-balances", () => {
  const result = fresh();
  for (const [id, price] of result.prices) parts.update(id, price);
  return result.balances;
});
export const movements = createCollection<MovementRow>("inv-movements", () => take().movements, { searchFields: ["number", "refNumber"] });
export const transfers = createCollection<TransferRow>("inv-transfers", () => take().transfers, { searchFields: ["number"], idPrefix: "trf" });
export const opnames = createCollection<OpnameRow>("inv-opnames", () => take().opnames, { searchFields: ["number"], idPrefix: "opn" });

const dec = (v: string | null | undefined) => roundDecimal(v ?? "0", 4) ?? "0.0000";

const runtime: LedgerStore = {
  balance: (key) => balances.find(key),
  saveBalance: (row) => {
    if (balances.find(row.id)) balances.update(row.id, row);
    else balances.insert(row);
  },
  companyQty: (partId) => dec(sumDecimals(balances.where((b) => b.partId === partId && b.store !== "reject").map((b) => b.qty))),
  addMovement: (row) => void movements.insert(row),
  part: (id) => parts.find(id),
  savePart: (id, patch) => void parts.update(id, patch),
};

export const post = (input: PostInput, actor: Actor, s: Say) => postTo(runtime, input, actor, s);

export const qtyOf = (partId: string, branchId: string, store: Store) => balances.find(`${partId}|${branchId}|${store}`)?.qty ?? "0.0000";
export const hasStock = (partId: string, branchId: string, store: Store, qty: string) => compareDecimal(qtyOf(partId, branchId, store), qty) !== -1;
