/**
 * Riwayat stok 90 hari yang konsisten: setiap kejadian (saldo awal, pembelian di pusat,
 * pengiriman ke customer, pengambilan produksi, transfer, hasil produksi, retur reject, opname)
 * dijalankan lewat `postTo()` — aturan yang sama dengan runtime — berurutan menurut tanggal,
 * jadi saldo akhir selalu sama dengan jumlah mutasinya. Deterministik (`faker.seed`).
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { compareDecimal, multiplyDecimal, roundDecimal } from "@ozwals/utils";
import type { Say } from "@ozwals/mock-server";
import { branches, BRANCH_JAKARTA, BRANCH_MEDAN, BRANCH_SURABAYA } from "../master/branches.mock";
import { parts, type PartRow } from "../master/parts.mock";
import { customers, suppliers } from "../master/partners.mock";
import { categories } from "../master/references.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { balanceKey, memoryStore, postTo, type Actor, type BalanceRow, type MovementRow, type MovementType, type PostLine, type Store } from "./ledger";
import type { FgLotRow, OpnameRow, ReservationRow, Stamp, TransferRow } from "./state";

export type SeedResult = {
  balances: BalanceRow[];
  movements: MovementRow[];
  transfers: TransferRow[];
  opnames: OpnameRow[];
  reservations: ReservationRow[];
  fgLots: FgLotRow[];
  prices: Map<string, { avgPrice: string; lastBuyPrice: string }>;
};

const s: Say = (id) => id;
const round0 = (v: string | null) => roundDecimal(v ?? "0", 0) ?? "0";

export function buildSeed(): SeedResult {
  faker.seed(51);
  const { store, balances, movements, prices } = memoryStore();
  const transfers: TransferRow[] = [];
  const opnames: OpnameRow[] = [];
  const reservations: ReservationRow[] = [];
  const fgLots: FgLotRow[] = [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const at = (dayOffset: number, hour = 9, minute = 0) => {
    const d = new Date(today);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d;
  };
  const code = (branchId: string) => branches.find(branchId)?.code ?? "";
  const actor = (key: string): Actor => {
    const u = users.find(`u-${key}`);
    return { id: u?.id ?? `u-${key}`, name: u?.name ?? key };
  };
  const stamp = (key: string, date: Date): Stamp => ({ userId: actor(key).id, userName: actor(key).name, at: date.toISOString() });
  const whOf: Record<string, string> = { [BRANCH_JAKARTA]: "wh-jakarta", [BRANCH_SURABAYA]: "wh-surabaya", [BRANCH_MEDAN]: "wh-medan" };
  const qty = (partId: string, branchId: string, st: Store = "stock") => store.balance(balanceKey(partId, branchId, st))?.qty ?? "0";
  const has = (partId: string, branchId: string, n: number, st: Store = "stock") => compareDecimal(qty(partId, branchId, st), String(n)) !== -1;

  const fgCat = categories.all().find((c) => c.code === "FG")?.id;
  const active = parts.all().filter((p) => p.status === "aktif");
  const goods = active.filter((p) => p.categoryId !== fgCat);
  const finished = active.filter((p) => p.categoryId === fgCat);
  const supplierList = suppliers.all().filter((x) => x.status === "aktif");
  const customerList = customers.all().filter((x) => x.status === "aktif");
  const low = new Set(faker.helpers.arrayElements(goods, 10).map((p) => p.id));
  const minOf = (p: PartRow, branchId: string) => Number(p.minQty[branchId] ?? "0");

  function run(type: MovementType, branchId: string, st: Store, date: Date, number: string, lines: PostLine[], who: string, extra: Partial<Parameters<typeof postTo>[1]> = {}) {
    if (!lines.length) return;
    postTo(store, { type, branchId, store: st, date: date.toISOString(), number, lines, ...extra }, actor(who), s);
  }

  // ── Saldo awal (hari −90) ────────────────────────────────────────────────
  const opening = at(-90, 8);
  for (const branchId of [BRANCH_JAKARTA, BRANCH_SURABAYA, BRANCH_MEDAN]) {
    const lines: PostLine[] = [];
    for (const p of goods) {
      const min = minOf(p, branchId);
      let n: number;
      if (branchId === BRANCH_JAKARTA) n = low.has(p.id) ? Math.floor(min * 0.4) : faker.number.int({ min: min * 2, max: min * 5 }) + 10;
      else if (low.has(p.id)) n = faker.helpers.arrayElement([0, Math.floor(min * 0.5)]);
      // Cabang: part yang punya minimum disimpan di atas minimum; sisanya kadang nol (→ "Indent").
      else if (min > 0) n = faker.number.int({ min: min * 2, max: min * 2 + 25 });
      else n = faker.datatype.boolean({ probability: branchId === BRANCH_SURABAYA ? 0.6 : 0.5 }) ? faker.number.int({ min: 3, max: 20 }) : 0;
      if (n > 0) lines.push({ partId: p.id, qty: String(n), unitCost: round0(multiplyDecimal(p.lastBuyPrice, "0.97")) });
    }
    run("OPENING", branchId, "stock", opening, issueNumber("stockMovement", code(branchId), opening)!, lines, whOf[branchId]!, { note: "Saldo awal" });
  }

  // ── Kejadian harian ──────────────────────────────────────────────────────
  type Pending = { date: Date; run: () => void };
  const pending: Pending[] = [];
  const due = (date: Date, fn: () => void) => pending.push({ date, run: fn });
  const flush = (until: Date) => {
    pending.sort((a, b) => a.date.getTime() - b.date.getTime());
    while (pending.length && pending[0]!.date <= until) pending.shift()!.run();
  };

  for (let d = -88; d <= -3; d++) {
    // Pembelian — hanya di pusat.
    if (faker.datatype.boolean({ probability: 0.35 })) {
      const date = at(d, 10, faker.number.int({ min: 0, max: 50 }));
      flush(date);
      const sup = faker.helpers.arrayElement(supplierList);
      const lines = faker.helpers.arrayElements(goods.filter((p) => !low.has(p.id)), { min: 2, max: 4 }).map((p) => ({
        partId: p.id,
        qty: String(faker.number.int({ min: 10, max: 40 })),
        unitCost: round0(multiplyDecimal(p.lastBuyPrice, faker.number.float({ min: 0.95, max: 1.08, fractionDigits: 2 }).toFixed(2))),
      }));
      const po = issueNumber("purchaseOrder", "", date)!;
      run("PURCHASE_IN", BRANCH_JAKARTA, "stock", date, issueNumber("stockMovement", "JKT", date)!, lines, "wh-jakarta", { refType: "purchaseOrder", refNumber: po, counterparty: { kind: "supplier", id: sup.id, name: sup.name } });
    }
    // Pengiriman ke customer dari cabang mana pun.
    if (faker.datatype.boolean({ probability: 0.6 })) {
      const date = at(d, 14, faker.number.int({ min: 0, max: 50 }));
      flush(date);
      const branchId = faker.helpers.weightedArrayElement([{ value: BRANCH_JAKARTA, weight: 5 }, { value: BRANCH_SURABAYA, weight: 3 }, { value: BRANCH_MEDAN, weight: 2 }]);
      const cust = faker.helpers.arrayElement(customerList);
      const lines = faker.helpers
        .arrayElements(goods, { min: 1, max: 3 })
        .map((p) => ({ partId: p.id, qty: String(faker.number.int({ min: 1, max: 5 })) }))
        .filter((l) => has(l.partId, branchId, Number(l.qty)));
      const sj = issueNumber("deliveryNote", code(branchId), date)!;
      run("SALES_OUT", branchId, "stock", date, sj, lines, whOf[branchId]!, { refType: "deliveryNote", refNumber: sj, counterparty: { kind: "customer", id: cust.id, name: cust.name } });
    }
    // Pengambilan bahan produksi (bon pengambilan) di Jakarta.
    if (faker.datatype.boolean({ probability: 0.3 })) {
      const date = at(d, 8, faker.number.int({ min: 0, max: 50 }));
      flush(date);
      const lines = faker.helpers
        .arrayElements(goods, { min: 1, max: 3 })
        .map((p) => ({ partId: p.id, qty: String(faker.number.int({ min: 2, max: 8 })) }))
        .filter((l) => has(l.partId, BRANCH_JAKARTA, Number(l.qty)));
      const slip = issueNumber("pickingSlip", "JKT", date)!;
      run("PROD_ISSUE", BRANCH_JAKARTA, "stock", date, slip, lines, "wh-jakarta", { refType: "pickingSlip", refNumber: slip, counterparty: { kind: "production", name: "Produksi" } });
    }
    // Transfer pusat → cabang, selesai dua hari kemudian.
    if (d % 10 === 0) {
      const date = at(d, 9);
      flush(date);
      const to = d % 20 === 0 ? BRANCH_SURABAYA : BRANCH_MEDAN;
      const lines = faker.helpers
        .arrayElements(goods.filter((p) => !low.has(p.id)), { min: 2, max: 4 })
        .map((p) => ({ partId: p.id, qty: String(faker.number.int({ min: 3, max: 10 })) }))
        .filter((l) => has(l.partId, BRANCH_JAKARTA, Number(l.qty)));
      if (lines.length) {
        const requestedAt = at(d - 1, 15);
        const number = issueNumber("stockTransfer", "JKT", requestedAt)!;
        const cp = (branchId: string) => ({ kind: "branch" as const, id: branchId, name: branches.find(branchId)!.name });
        run("TRANSFER_OUT", BRANCH_JAKARTA, "stock", date, number, lines, "wh-jakarta", { refType: "stockTransfer", refNumber: number, counterparty: cp(to) });
        const receivedAt = at(d + 2, 11);
        due(receivedAt, () => run("TRANSFER_IN", to, "stock", receivedAt, number, lines, whOf[to]!, { refType: "stockTransfer", refNumber: number, counterparty: cp(BRANCH_JAKARTA) }));
        transfers.push({
          id: `trf-seed-${transfers.length + 1}`, number, fromBranchId: BRANCH_JAKARTA, toBranchId: to, status: "received", lines: lines.map(({ partId, qty }) => ({ partId, qty })),
          requested: stamp(whOf[to]!, requestedAt), approved: stamp("wh-jakarta", date), received: stamp(whOf[to]!, receivedAt), createdAt: requestedAt.toISOString(),
        });
      }
    }
    // Hasil produksi masuk gudang FG / WIP.
    if (d % 12 === 0 && finished.length) {
      const date = at(d, 16);
      flush(date);
      const p = faker.helpers.arrayElement(finished);
      const st: Store = faker.datatype.boolean({ probability: 0.7 }) ? "fg" : "wip";
      const slip = issueNumber("storageSlip", "JKT", date)!;
      run("PROD_RECEIPT", BRANCH_JAKARTA, st, date, slip, [{ partId: p.id, qty: String(faker.number.int({ min: 1, max: 3 })), unitCost: round0(multiplyDecimal(p.lastBuyPrice, "3")) }], "wh-jakarta", {
        refType: "storageSlip", refNumber: slip, counterparty: { kind: "production", name: "Produksi" },
      });
    }
    // Barang jadi dikirim ke customer.
    if (d % 12 === 6 && finished.length) {
      const date = at(d, 15);
      flush(date);
      const p = faker.helpers.arrayElement(finished);
      if (has(p.id, BRANCH_JAKARTA, 1, "fg")) {
        const cust = faker.helpers.arrayElement(customerList);
        const sj = issueNumber("deliveryNote", "JKT", date)!;
        run("SALES_OUT", BRANCH_JAKARTA, "fg", date, sj, [{ partId: p.id, qty: "1" }], "wh-jakarta", { refType: "deliveryNote", refNumber: sj, counterparty: { kind: "customer", id: cust.id, name: cust.name } });
      }
    }
    // Retur reject dari customer.
    if (d % 17 === 0) {
      const date = at(d, 13);
      flush(date);
      const branchId = faker.helpers.arrayElement([BRANCH_JAKARTA, BRANCH_SURABAYA, BRANCH_MEDAN]);
      const cust = faker.helpers.arrayElement(customerList);
      const number = issueNumber("salesReturn", code(branchId), date)!;
      run("RETURN_IN", branchId, "reject", date, number, [{ partId: faker.helpers.arrayElement(goods).id, qty: "1" }], whOf[branchId]!, {
        refType: "salesReturn", refNumber: number, counterparty: { kind: "customer", id: cust.id, name: cust.name }, note: "Reject — rusak saat pemakaian",
      });
    }
    // Stok gudang reject untuk barang yang reject pada Goods Receipt (dasar retur ke vendor).
    if (d === -6) {
      const date = at(d, 11);
      flush(date);
      const number = issueNumber("goodsReceipt", "", date)!;
      // Semua part punya stok reject awal, supaya retur reject ke vendor selalu punya barang.
      run("MANUAL_IN", BRANCH_JAKARTA, "reject", date, number, goods.map((p) => ({ partId: p.id, qty: "2" })), "wh-jakarta", {
        refType: "goodsReceipt", refNumber: number, counterparty: { kind: "supplier", name: "PT Baja Nusantara" }, note: "Reject pembelian",
      });
    }
    // Opname Surabaya (selesai) hari −20.
    if (d === -20) {
      const date = at(d, 16);
      flush(date);
      const number = issueNumber("stockOpname", "SBY", date)!;
      const snapshot = goods.filter((p) => compareDecimal(qty(p.id, BRANCH_SURABAYA), "0") === 1);
      const diffs = new Map(faker.helpers.arrayElements(snapshot.filter((p) => has(p.id, BRANCH_SURABAYA, 3)), 3).map((p) => [p.id, faker.helpers.arrayElement([-2, -1, 1])]));
      const lines = snapshot.map((p) => ({ partId: p.id, systemQty: qty(p.id, BRANCH_SURABAYA), countedQty: String(Number(qty(p.id, BRANCH_SURABAYA)) + (diffs.get(p.id) ?? 0)) }));
      const adjust = [...diffs].map(([partId, n]) => ({ partId, qty: String(n) }));
      run("ADJUST", BRANCH_SURABAYA, "stock", date, number, adjust, "wh-surabaya", { refType: "stockOpname", refNumber: number, note: "Selisih stock opname" });
      opnames.push({
        id: "opn-seed-1", number, branchId: BRANCH_SURABAYA, store: "stock", status: "posted", lines, snapshotAt: at(d, 8).toISOString(),
        created: stamp("wh-surabaya", at(d, 8)), posted: stamp("wh-surabaya", date),
        adjustments: adjust.map((a) => ({ ...a, value: round0(multiplyDecimal(a.qty, store.part(a.partId)!.avgPrice)) })), createdAt: at(d, 8).toISOString(),
      });
    }
  }
  flush(at(-2, 0));

  // ── Dokumen yang masih berjalan ──────────────────────────────────────────
  // Transfer In Transit Jakarta → Surabaya.
  {
    const requestedAt = at(-2, 10);
    const approvedAt = at(-1, 9);
    const number = issueNumber("stockTransfer", "JKT", requestedAt)!;
    const lines = goods.filter((p) => !low.has(p.id) && has(p.id, BRANCH_JAKARTA, 6)).slice(0, 3).map((p) => ({ partId: p.id, qty: "4" }));
    run("TRANSFER_OUT", BRANCH_JAKARTA, "stock", approvedAt, number, lines, "wh-jakarta", { refType: "stockTransfer", refNumber: number, counterparty: { kind: "branch", id: BRANCH_SURABAYA, name: branches.find(BRANCH_SURABAYA)!.name } });
    transfers.push({ id: "trf-seed-transit", number, fromBranchId: BRANCH_JAKARTA, toBranchId: BRANCH_SURABAYA, status: "in_transit", lines, requested: stamp("wh-surabaya", requestedAt), approved: stamp("wh-jakarta", approvedAt), createdAt: requestedAt.toISOString() });
  }
  // Permintaan Medan ke Jakarta, menunggu approve.
  {
    const requestedAt = at(-1, 14);
    const number = issueNumber("stockTransfer", "JKT", requestedAt)!;
    const lines = [...low].slice(0, 2).map((partId) => ({ partId, qty: "2" })).concat(goods.filter((p) => !low.has(p.id)).slice(5, 7).map((p) => ({ partId: p.id, qty: "5" })));
    transfers.push({ id: "trf-seed-request", number, fromBranchId: BRANCH_JAKARTA, toBranchId: BRANCH_MEDAN, status: "requested", lines, note: "Stok Medan menipis untuk proyek perkebunan", requested: stamp("wh-medan", requestedAt), createdAt: requestedAt.toISOString() });
  }
  // Opname Medan sedang dihitung.
  {
    const startedAt = at(-1, 8);
    const number = issueNumber("stockOpname", "MDN", startedAt)!;
    const snapshot = goods.filter((p) => compareDecimal(qty(p.id, BRANCH_MEDAN), "0") === 1);
    const lines = snapshot.map((p, i) => ({ partId: p.id, systemQty: qty(p.id, BRANCH_MEDAN), countedQty: i % 2 === 0 ? qty(p.id, BRANCH_MEDAN) : null }));
    opnames.push({ id: "opn-seed-2", number, branchId: BRANCH_MEDAN, store: "stock", status: "counting", lines, snapshotAt: startedAt.toISOString(), created: stamp("wh-medan", startedAt), createdAt: startedAt.toISOString() });
  }

  // Reservasi stok per project (007): beberapa part di Jakarta dicadangkan untuk SO.
  {
    const reservedAt = at(-6, 10);
    faker.helpers.arrayElements(goods.filter((p) => has(p.id, BRANCH_JAKARTA, 10)), 6).forEach((p, i) => {
      const qty = String(faker.number.int({ min: 2, max: 8 }));
      reservations.push({
        id: `rsv-seed-${i + 1}`,
        partId: p.id,
        branchId: BRANCH_JAKARTA,
        store: "stock",
        qty,
        projectNumber: `SO/2026/10/${String(60 + i).padStart(4, "0")}`,
        soId: `so-resv-${i + 1}`,
        note: "Cadangan material project",
        created: stamp("ppic", reservedAt),
        createdAt: reservedAt.toISOString(),
      });
    });
  }

  // Lot barang jadi per project (008): dinilai dengan biaya produksi aktual (bukan harga Inventory).
  {
    const madeAt = at(-4, 16);
    finished.slice(0, 5).forEach((p, i) => {
      const qty = String(faker.number.int({ min: 1, max: 3 }));
      // Biaya aktual ~ 3× harga material (material + TK + mesin + overhead), dibulatkan ke ribuan.
      const unitCost = round0(multiplyDecimal(p.lastBuyPrice, faker.number.float({ min: 2.6, max: 3.6, fractionDigits: 2 }).toFixed(2)));
      fgLots.push({
        id: `lot-seed-${i + 1}`,
        partId: p.id,
        branchId: BRANCH_JAKARTA,
        store: i % 2 === 0 ? "fg" : "wip",
        projectNumber: `SO/2026/10/${String(70 + i).padStart(4, "0")}`,
        soId: `so-fg-${i + 1}`,
        qty,
        unitCost,
        createdAt: madeAt.toISOString(),
      });
    });
  }

  return { balances: [...balances.values()], movements, transfers, opnames, reservations, fgLots, prices };
}
