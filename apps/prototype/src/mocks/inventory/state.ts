/**
 * Koleksi gudang (saldo, mutasi, transfer, opname) + `post()` runtime yang menulis ke koleksi.
 * Seed keempat koleksi dibangun sekali oleh `buildSeed()` (riwayat 90 hari lewat aturan yang
 * sama), lalu dibagi ke masing-masing koleksi.
 */
import { createCollection, type Say } from "@ozwals/mock-server";
import { compareDecimal, multiplyDecimal, roundDecimal, sumDecimals } from "@ozwals/utils";
import { parts, setPurchaseMovementSource } from "../master/parts.mock";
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

/** Reservasi stok per project (007): stok dicadangkan agar tidak terpakai order lain. */
export type ReservationRow = {
  id: string;
  partId: string;
  branchId: string;
  store: Store;
  qty: string;
  /** Nomor project/SO pemilik cadangan. */
  projectNumber: string;
  soId?: string;
  note?: string;
  created: Stamp;
  createdAt: string;
};

/** Lot barang jadi/setengah jadi terikat project, dinilai dengan biaya produksi aktual (008). */
export type FgLotRow = {
  id: string;
  partId: string;
  branchId: string;
  store: Store; // wip | fg
  projectNumber: string;
  soId?: string;
  qty: string;
  /** Biaya produksi aktual per unit (material + TK + mesin + overhead). */
  unitCost: string;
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
export const reservations = createCollection<ReservationRow>("inv-reservations", () => take().reservations, { searchFields: ["projectNumber"], idPrefix: "rsv" });
export const fgLots = createCollection<FgLotRow>("inv-fg-lots", () => take().fgLots, { searchFields: ["projectNumber"], idPrefix: "lot" });

// Beri master data akses ke mutasi pembelian (riwayat harga beli) tanpa impor melingkar.
setPurchaseMovementSource(() =>
  movements.all().map((m) => ({ partId: m.partId, type: m.type, date: m.date, number: m.number, refNumber: m.refNumber, unitCost: m.unitCost, qty: m.qty, counterparty: m.counterparty })),
);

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

export const post = (input: PostInput, actor: Actor, s: Say) => {
  const result = postTo(runtime, input, actor, s);
  // Hasil produksi masuk WIP/FG terikat project, dinilai biaya aktual (008).
  if (Array.isArray(result) && input.type === "PROD_RECEIPT" && input.projectNumber) {
    for (const row of result) {
      fgLots.insert({
        partId: row.partId,
        branchId: row.branchId,
        store: row.store,
        projectNumber: input.projectNumber,
        qty: row.qty,
        unitCost: row.unitCost,
        createdAt: row.createdAt,
      });
    }
  }
  return result;
};

export const qtyOf = (partId: string, branchId: string, store: Store) => balances.find(`${partId}|${branchId}|${store}`)?.qty ?? "0.0000";
export const hasStock = (partId: string, branchId: string, store: Store, qty: string) => compareDecimal(qtyOf(partId, branchId, store), qty) !== -1;

/** Qty tercadang untuk part di satu cabang (semua store, karena reservasi dicatat per store). */
export const reservedQty = (partId: string, branchId: string, store?: Store) =>
  dec(sumDecimals(reservations.where((r) => r.partId === partId && r.branchId === branchId && (!store || r.store === store)).map((r) => r.qty)));

/** Qty tersedia = qty − tercadang. */
export const availableQty = (partId: string, branchId: string, store: Store) =>
  dec(sumDecimals([qtyOf(partId, branchId, store), `-${reservedQty(partId, branchId, store)}`]));

/** Lot barang jadi/setengah jadi untuk satu part (per project, biaya aktual). */
export const lotsOf = (partId: string) => fgLots.where((l) => l.partId === partId);

/** Nilai FG/WIP dari lot (qty × biaya aktual), bukan harga Inventory. */
export const fgLotValue = (partId: string, store?: Store) => {
  const total = sumDecimals(fgLots.where((l) => l.partId === partId && (!store || l.store === store)).map((l) => multiplyDecimal(l.qty, l.unitCost) ?? "0"));
  return roundDecimal(total ?? "0", 2) ?? "0";
};
