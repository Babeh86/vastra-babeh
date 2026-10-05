/**
 * Buku stok — satu-satunya tempat saldo berubah. Semua mutasi (barang masuk/keluar manual,
 * transfer, opname, dan nanti penjualan/pembelian/produksi) lewat `post()`, jadi aturannya
 * ditulis sekali:
 *
 *  - saldo qty per (part, cabang, store); stok tidak boleh minus;
 *  - satu harga untuk semua cabang = `Part.avgPrice` (harga Inventory perusahaan). Harga hanya
 *    berubah saat barang masuk berharga (pembelian / dari supplier / hasil produksi), dengan
 *    rata-rata bergerak atas qty seluruh perusahaan (stock + wip + fg, tanpa reject);
 *  - barang dari supplier hanya boleh masuk di kantor pusat (Jakarta);
 *  - store `reject` tidak bernilai; `wip`/`fg` hanya di cabang produksi.
 *
 * Penyimpanan dipisah lewat `LedgerStore` supaya seed bisa membangun riwayat panjang di memori
 * (cepat) lalu menyerahkan hasilnya ke koleksi, sedangkan runtime menulis ke koleksi.
 */
import { compareDecimal, divideDecimal, multiplyDecimal, roundDecimal, sumDecimals } from "@ozwals/utils";
import type { Say } from "@ozwals/mock-server";
import { branches, BRANCH_JAKARTA } from "../master/branches.mock";
import { parts, type PartRow } from "../master/parts.mock";

export const HQ_BRANCH = BRANCH_JAKARTA;

export type Store = "stock" | "wip" | "fg" | "reject";
export const STORES: Store[] = ["stock", "wip", "fg", "reject"];
export type MovementType =
  | "OPENING"
  | "PURCHASE_IN"
  | "SALES_OUT"
  | "RETURN_IN"
  | "PROD_ISSUE"
  | "PROD_RECEIPT"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "ADJUST"
  | "MANUAL_IN"
  | "MANUAL_OUT"
  | "SCRAP";

const IN_TYPES = new Set<MovementType>(["OPENING", "PURCHASE_IN", "RETURN_IN", "PROD_RECEIPT", "TRANSFER_IN", "MANUAL_IN"]);
const OUT_TYPES = new Set<MovementType>(["SALES_OUT", "PROD_ISSUE", "TRANSFER_OUT", "MANUAL_OUT", "SCRAP"]);

export type Counterparty = { kind: "customer" | "supplier" | "branch" | "production" | "other"; id?: string; name: string };

export type BalanceRow = { id: string; partId: string; branchId: string; store: Store; qty: string; lastMovementAt?: string };

export type MovementRow = {
  id: string;
  number: string;
  date: string;
  type: MovementType;
  partId: string;
  branchId: string;
  store: Store;
  /** Bertanda: positif masuk, negatif keluar. */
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
  createdAt: string;
};

export type PostLine = { partId: string; qty: string; unitCost?: string };
export type PostInput = {
  type: MovementType;
  branchId: string;
  store: Store;
  date?: string;
  number: string;
  refType?: string;
  refNumber?: string;
  counterparty?: Counterparty;
  note?: string;
  lines: PostLine[];
};
export type Actor = { id: string; name: string };

export type LedgerStore = {
  balance(key: string): BalanceRow | undefined;
  saveBalance(row: BalanceRow): void;
  companyQty(partId: string): string;
  addMovement(row: MovementRow): void;
  part(id: string): Pick<PartRow, "id" | "code" | "avgPrice" | "lastBuyPrice"> | undefined;
  savePart(id: string, patch: { avgPrice?: string; lastBuyPrice?: string }): void;
};

export type PostError = { status: 409 | 422; code: string; message: string; fieldErrors?: Record<string, string[]> };

export const balanceKey = (partId: string, branchId: string, store: Store) => `${partId}|${branchId}|${store}`;

const dec = (v: string | null | undefined) => roundDecimal(v ?? "0", 4) ?? "0.0000";
const isPositive = (v: string | undefined) => !!v && compareDecimal(v, "0") === 1;
const isValid = (v: string | undefined) => !!v && /^-?\d+(\.\d+)?$/.test(v);

/** Masuk yang membawa harga dan menggeser harga Inventory. */
export function isPricedIn(type: MovementType, counterparty?: Counterparty) {
  return type === "OPENING" || type === "PURCHASE_IN" || type === "PROD_RECEIPT" || (type === "MANUAL_IN" && counterparty?.kind === "supplier");
}

let seq = 0;
const movementId = () => `mv-${Date.now().toString(36)}${(seq++).toString(36)}`;

export function postTo(store: LedgerStore, input: PostInput, actor: Actor, s: Say): MovementRow[] | PostError {
  const branch = branches.find(input.branchId);
  if (!branch) return { status: 422, code: "invalid", message: s("Cabang tidak ditemukan.", "Branch not found."), fieldErrors: { branchId: [s("Cabang tidak ditemukan.", "Branch not found.")] } };
  if ((input.store === "wip" || input.store === "fg") && !branch.isProduction) {
    return { status: 422, code: "invalid", message: s("Gudang WIP/FG hanya ada di cabang produksi.", "WIP/FG stores exist only at the production branch."), fieldErrors: { store: [s("Hanya di cabang produksi.", "Production branch only.")] } };
  }
  const priced = isPricedIn(input.type, input.counterparty) && input.store !== "reject";
  if ((input.type === "PURCHASE_IN" || (input.type === "MANUAL_IN" && input.counterparty?.kind === "supplier")) && input.branchId !== HQ_BRANCH) {
    return { status: 422, code: "purchase_hq_only", message: s("Barang dari supplier hanya boleh masuk di kantor pusat. Cabang diisi lewat transfer.", "Goods from suppliers may only be received at head office. Branches are supplied by transfer."), fieldErrors: { branchId: [s("Pembelian hanya lewat pusat.", "Purchasing goes through head office.")] } };
  }
  if (!input.lines.length) return { status: 422, code: "invalid", message: s("Minimal satu baris part.", "At least one part line."), fieldErrors: { lines: [s("Minimal satu baris part.", "At least one part line.")] } };

  // Validasi semua baris dulu — satu dokumen masuk utuh atau ditolak utuh.
  const errors: Record<string, string[]> = {};
  const need = new Map<string, string>(); // kebutuhan keluar per part (baris ganda dijumlah)
  input.lines.forEach((line, i) => {
    if (!store.part(line.partId)) errors[`lines.${i}.partId`] = [s("Part tidak ditemukan.", "Part not found.")];
    const signedOk = input.type === "ADJUST" ? isValid(line.qty) && compareDecimal(line.qty, "0") !== 0 : isPositive(line.qty);
    if (!signedOk) errors[`lines.${i}.qty`] = [s("Qty harus lebih dari 0.", "Qty must be greater than 0.")];
    if (priced && !(line.unitCost && isValid(line.unitCost) && compareDecimal(line.unitCost, "0") !== -1)) {
      errors[`lines.${i}.unitCost`] = [s("Harga wajib diisi.", "Price is required.")];
    }
    const out = OUT_TYPES.has(input.type) ? line.qty : input.type === "ADJUST" && compareDecimal(line.qty, "0") === -1 ? line.qty.replace("-", "") : null;
    if (out && isValid(out)) need.set(line.partId, dec(sumDecimals([need.get(line.partId) ?? "0", out])));
  });
  if (Object.keys(errors).length) return { status: 422, code: "invalid", message: s("Periksa baris part.", "Check the part lines."), fieldErrors: errors };
  for (const [partId, qty] of need) {
    const have = store.balance(balanceKey(partId, input.branchId, input.store))?.qty ?? "0";
    if (compareDecimal(have, qty) === -1) {
      const code = store.part(partId)?.code ?? partId;
      return {
        status: 409,
        code: "insufficient_stock",
        message: s(`Stok ${code} di ${branch.name} tidak cukup: tersedia ${Number(have)}, diminta ${Number(qty)}.`, `Not enough ${code} at ${branch.name}: ${Number(have)} available, ${Number(qty)} requested.`),
      };
    }
  }

  const date = input.date ?? new Date().toISOString();
  const now = new Date().toISOString();
  return input.lines.map((line) => {
    const part = store.part(line.partId)!;
    const key = balanceKey(line.partId, input.branchId, input.store);
    const current = store.balance(key) ?? { id: key, partId: line.partId, branchId: input.branchId, store: input.store, qty: "0" };
    const signed = OUT_TYPES.has(input.type) ? `-${line.qty.replace(/^[-+]/, "")}` : IN_TYPES.has(input.type) ? line.qty.replace(/^\+/, "") : line.qty;

    let unitCost = input.store === "reject" ? "0" : dec(part.avgPrice);
    if (priced) {
      // Rata-rata bergerak atas qty seluruh perusahaan sebelum barang ini masuk.
      const companyQty = store.companyQty(line.partId);
      const oldValue = multiplyDecimal(companyQty, part.avgPrice) ?? "0";
      const inValue = multiplyDecimal(line.qty, line.unitCost!) ?? "0";
      const totalQty = sumDecimals([companyQty, line.qty]) ?? line.qty;
      const avg = compareDecimal(companyQty, "0") === 1 ? divideDecimal(sumDecimals([oldValue, inValue]) ?? inValue, totalQty) : dec(line.unitCost);
      unitCost = dec(line.unitCost);
      store.savePart(part.id, {
        avgPrice: dec(avg),
        ...(input.type === "PURCHASE_IN" || input.type === "MANUAL_IN" ? { lastBuyPrice: dec(line.unitCost) } : {}),
      });
    }

    const qtyAfter = dec(sumDecimals([current.qty, signed]));
    store.saveBalance({ ...current, qty: qtyAfter, lastMovementAt: date });
    const row: MovementRow = {
      id: movementId(),
      number: input.number,
      date,
      type: input.type,
      partId: line.partId,
      branchId: input.branchId,
      store: input.store,
      qty: dec(signed),
      unitCost,
      value: dec(roundDecimal(multiplyDecimal(signed, unitCost) ?? "0", 2)),
      balanceAfter: qtyAfter,
      refType: input.refType,
      refNumber: input.refNumber,
      counterparty: input.counterparty,
      userId: actor.id,
      userName: actor.name,
      note: input.note,
      createdAt: now,
    };
    store.addMovement(row);
    return row;
  });
}

/** Penyimpanan di memori — dipakai seed. */
export function memoryStore() {
  const balances = new Map<string, BalanceRow>();
  const movements: MovementRow[] = [];
  const prices = new Map<string, { avgPrice: string; lastBuyPrice: string }>();
  const store: LedgerStore = {
    balance: (key) => balances.get(key),
    saveBalance: (row) => void balances.set(row.id, row),
    companyQty: (partId) =>
      dec(sumDecimals([...balances.values()].filter((b) => b.partId === partId && b.store !== "reject").map((b) => b.qty))),
    addMovement: (row) => void movements.push(row),
    part: (id) => {
      const p = parts.find(id);
      if (!p) return undefined;
      const price = prices.get(id);
      return { id: p.id, code: p.code, avgPrice: price?.avgPrice ?? p.avgPrice, lastBuyPrice: price?.lastBuyPrice ?? p.lastBuyPrice };
    },
    savePart: (id, patch) => {
      const p = store.part(id)!;
      prices.set(id, { avgPrice: patch.avgPrice ?? p.avgPrice, lastBuyPrice: patch.lastBuyPrice ?? p.lastBuyPrice });
    },
  };
  return { store, balances, movements, prices };
}
