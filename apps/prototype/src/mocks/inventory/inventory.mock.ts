/**
 * Backend palsu /inventory/* dan /warehouse/movements — mengikuti kontrak di
 * features/inventory/inventory.api.ts dan features/warehouse/warehouse.api.ts.
 */
import { conflict, created, fail, http, invalid, noContent, notFound, ok, readListQuery, requireAuth, say, type DemoUser, type ListOptions } from "@ozwals/mock-server";
import { compareDecimal, multiplyDecimal, roundDecimal, sumDecimals } from "@ozwals/utils";
import { branches } from "../master/branches.mock";
import { parts, type PartRow } from "../master/parts.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { STORES, type Counterparty, type MovementRow, type MovementType, type PostError, type Store } from "./ledger";
import { balances, fgLotValue, fgLots, movements, post, qtyOf, reservations, reservedQty, transfers } from "./state";

const dec = (v: string | null | undefined, places = 4) => roundDecimal(v ?? "0", places) ?? "0";

/** Cabang user (null = semua cabang / Superadmin). */
export function branchOf(user: DemoUser): string | null {
  if (user.permissions.includes("*")) return null;
  return users.find(user.id)?.branchId ?? null;
}

/** Gudang hanya boleh menulis untuk cabangnya sendiri. */
export function canActOn(user: DemoUser, branchId: string) {
  const own = branchOf(user);
  return own === null || own === branchId;
}

export function postError(e: PostError) {
  return e.status === 422 ? invalid(e.fieldErrors ?? {}, e.message) : fail(e.status, e.code, e.message);
}

/** Paging & urut untuk daftar yang dihitung (bukan koleksi langsung). */
export function pageOf<T>(rows: T[], q: ListOptions, sortable: Record<string, (row: T) => string | number>) {
  let result = rows;
  if (q.sort) {
    const [field, direction] = q.sort.split(",")[0]!.split(":");
    const get = sortable[field ?? ""];
    if (get) {
      result = [...rows].sort((a, b) => {
        const x = get(a);
        const y = get(b);
        const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "id");
        return direction === "desc" ? -c : c;
      });
    }
  }
  if (!q.page || !q.pageSize) return { rows: result };
  const start = (q.page - 1) * q.pageSize;
  const total = result.length;
  return { rows: result.slice(start, start + q.pageSize), pagination: { page: q.page, pageSize: q.pageSize, total, totalPages: Math.max(1, Math.ceil(total / q.pageSize)) } };
}

type StoreGroup = "all" | "stock" | "fg" | "reject";
const storesOf = (group: string | undefined): Store[] =>
  group === "stock" ? ["stock"] : group === "fg" ? ["wip", "fg"] : group === "reject" ? ["reject"] : ["stock", "wip", "fg", "reject"];

function itemOf(part: PartRow, stores: Store[]) {
  const rows = balances.where((b) => b.partId === part.id && stores.includes(b.store));
  const qty: Record<string, string> = {};
  for (const b of rows) qty[b.branchId] = dec(sumDecimals([qty[b.branchId] ?? "0", b.qty]));
  // Stock dinilai harga Inventory; FG/WIP dinilai biaya produksi aktual lot (008).
  const stockValued = rows.filter((b) => b.store === "stock").map((b) => b.qty);
  const stockValue = dec(multiplyDecimal(dec(sumDecimals(stockValued)), part.avgPrice), 2);
  const fgValue = stores.includes("fg") || stores.includes("wip") ? fgLotValue(part.id) : "0";
  const stockQty = (branchId: string) => balances.find(`${part.id}|${branchId}|stock`)?.qty ?? "0";
  // Tercadang & tersedia per cabang (reservasi dicatat per store; dijumlah per cabang).
  const reserved: Record<string, string> = {};
  const available: Record<string, string> = {};
  for (const b of branches.all()) {
    const res = dec(sumDecimals(stores.map((st) => reservedQty(part.id, b.id, st))));
    if (compareDecimal(res, "0") !== 0) reserved[b.id] = res;
    available[b.id] = dec(sumDecimals([qty[b.id] ?? "0", `-${res}`]));
  }
  return {
    partId: part.id,
    code: part.code,
    name: part.name,
    categoryId: part.categoryId,
    uomId: part.uomId,
    avgPrice: part.avgPrice,
    sellPrice: part.sellPrice,
    status: part.status,
    qty,
    reserved,
    available,
    totalQty: dec(sumDecimals(Object.values(qty))),
    value: dec(sumDecimals([stockValue, fgValue]), 2),
    belowMin: branches
      .all()
      .filter((b) => compareDecimal(part.minQty[b.id] ?? "0", "0") === 1 && compareDecimal(stockQty(b.id), part.minQty[b.id]!) === -1)
      .map((b) => b.id),
    lastMovementAt: rows.reduce<string | undefined>((max, b) => (b.lastMovementAt && (!max || b.lastMovementAt > max) ? b.lastMovementAt : max), undefined),
  };
}

const MANUAL_KINDS: Record<"in" | "out", Counterparty["kind"][]> = {
  in: ["supplier", "customer", "production", "other"],
  out: ["customer", "supplier", "production", "other"],
};

export function inventoryHandlers(base: string) {
  return [
    http.get(`${base}/inventory/items`, ({ request }) => {
      const guard = requireAuth(request, "inventory.stock.read");
      if (guard.response) return guard.response;
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const stores = storesOf(f.store as StoreGroup);
      const search = q.search?.toLowerCase();
      let rows = parts
        .all()
        .filter((p) => !f.categoryId || p.categoryId === f.categoryId)
        .filter((p) => !search || p.code.toLowerCase().includes(search) || p.name.toLowerCase().includes(search))
        .map((p) => itemOf(p, stores))
        .filter((i) => i.status === "aktif" || compareDecimal(i.totalQty, "0") !== 0);
      if (f.store === "fg" || f.store === "reject") rows = rows.filter((i) => compareDecimal(i.totalQty, "0") !== 0);
      if (f.belowMin === "1") rows = rows.filter((i) => (f.branchId ? i.belowMin.includes(f.branchId) : i.belowMin.length > 0));
      if (f.idle === "1") {
        const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString();
        rows = rows.filter((i) => compareDecimal(i.totalQty, "0") === 1 && (!i.lastMovementAt || i.lastMovementAt < cutoff));
      }
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "code:asc" }, {
        code: (i) => i.code,
        name: (i) => i.name,
        totalQty: (i) => Number(i.totalQty),
        value: (i) => Number(i.value),
      });
      return ok(page, { pagination });
    }),

    http.get(`${base}/inventory/items/:partId`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "inventory.stock.read");
      if (guard.response) return guard.response;
      const part = parts.find(String(params.partId));
      if (!part) return notFound(s("Part tidak ditemukan.", "Part not found."));
      const mine = movements.where((m) => m.partId === part.id);
      const firstIn = mine.filter((m) => compareDecimal(m.qty, "0") === 1).reduce<MovementRow | undefined>((a, m) => (!a || m.date < a.date ? m : a), undefined);
      const lastOut = mine.filter((m) => compareDecimal(m.qty, "0") === -1).reduce<MovementRow | undefined>((a, m) => (!a || m.date > a.date ? m : a), undefined);
      return ok({
        item: itemOf(part, STORES),
        balances: balances.where((b) => b.partId === part.id),
        reservations: reservations.where((r) => r.partId === part.id),
        fgLots: fgLots.where((l) => l.partId === part.id),
        firstIn: firstIn ? { date: firstIn.date, number: firstIn.number, counterparty: firstIn.counterparty } : null,
        lastOut: lastOut ? { date: lastOut.date, number: lastOut.number, counterparty: lastOut.counterparty } : null,
      });
    }),

    http.get(`${base}/inventory/summary`, ({ request }) => {
      const guard = requireAuth(request, "inventory.stock.read");
      if (guard.response) return guard.response;
      const branchId = new URL(request.url).searchParams.get("branchId") || null;
      const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString();
      let value = "0";
      let belowMin = 0;
      let idle = 0;
      for (const part of parts.all()) {
        const rows = balances.where((b) => b.partId === part.id && (!branchId || b.branchId === branchId));
        const qty = dec(sumDecimals(rows.filter((b) => b.store !== "reject").map((b) => b.qty)));
        value = dec(sumDecimals([value, multiplyDecimal(qty, part.avgPrice) ?? "0"]), 2);
        const item = itemOf(part, ["stock"]);
        if (branchId ? item.belowMin.includes(branchId) : item.belowMin.length) belowMin += 1;
        const last = rows.reduce<string | undefined>((m, b) => (b.lastMovementAt && (!m || b.lastMovementAt > m) ? b.lastMovementAt : m), undefined);
        if (compareDecimal(qty, "0") === 1 && (!last || last < cutoff)) idle += 1;
      }
      const openTransfers = transfers.where((t) => (t.status === "requested" || t.status === "in_transit") && (!branchId || t.fromBranchId === branchId || t.toBranchId === branchId)).length;
      return ok({ stockValue: value, belowMinCount: belowMin, idleCount: idle, openTransfers });
    }),

    http.get(`${base}/inventory/stock`, ({ request }) => {
      const guard = requireAuth(request, "inventory.stock.read");
      if (guard.response) return guard.response;
      const p = new URL(request.url).searchParams;
      const rows = balances
        .where((b) => (!p.get("partId") || b.partId === p.get("partId")) && (!p.get("branchId") || b.branchId === p.get("branchId")) && (!p.get("store") || b.store === p.get("store")))
        .map((b) => {
          const res = reservedQty(b.partId, b.branchId, b.store);
          return { ...b, reserved: res, available: dec(sumDecimals([b.qty, `-${res}`])) };
        });
      return ok(rows);
    }),

    /** Reservasi stok per project (007). */
    http.get(`${base}/inventory/reservations`, ({ request }) => {
      const guard = requireAuth(request, "inventory.stock.read");
      if (guard.response) return guard.response;
      const p = new URL(request.url).searchParams;
      return ok(reservations.where((r) => (!p.get("partId") || r.partId === p.get("partId")) && (!p.get("branchId") || r.branchId === p.get("branchId"))));
    }),

    http.post(`${base}/inventory/reservations`, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "inventory.stock.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as { partId?: string; branchId?: string; store?: Store; qty?: string; projectNumber?: string; soId?: string; note?: string };
      const errors: Record<string, string[]> = {};
      const part = parts.find(body.partId ?? "");
      if (!part) errors.partId = [s("Part wajib dipilih.", "Part is required.")];
      const branch = branches.find(body.branchId ?? "");
      if (!branch) errors.branchId = [s("Cabang wajib dipilih.", "Branch is required.")];
      if (!body.projectNumber?.trim()) errors.projectNumber = [s("Nomor project wajib diisi.", "Project number is required.")];
      if (!body.qty || !/^\d+(\.\d+)?$/.test(body.qty) || compareDecimal(body.qty, "0") !== 1) errors.qty = [s("Qty harus lebih dari 0.", "Qty must be greater than 0.")];
      if (Object.keys(errors).length) return invalid(errors);
      const store = body.store ?? "stock";
      const free = dec(sumDecimals([qtyOf(body.partId!, body.branchId!, store), `-${reservedQty(body.partId!, body.branchId!, store)}`]));
      if (compareDecimal(body.qty!, free) === 1) {
        return conflict("insufficient_stock", s(`Tersedia ${Number(free)} — tidak bisa mencadangkan ${Number(body.qty)}.`, `Available ${Number(free)} — cannot reserve ${Number(body.qty)}.`));
      }
      const me = users.find(guard.user.id);
      return created(
        reservations.insert({
          partId: body.partId!, branchId: body.branchId!, store, qty: body.qty!, projectNumber: body.projectNumber!.trim(), soId: body.soId, note: body.note,
          created: { userId: guard.user.id, userName: me?.name ?? guard.user.name, at: new Date().toISOString() }, createdAt: new Date().toISOString(),
        }),
      );
    }),

    http.post(`${base}/inventory/reservations/:id/release`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "inventory.stock.write");
      if (guard.response) return guard.response;
      const row = reservations.find(String(params.id));
      if (!row) return notFound(s("Reservasi tidak ditemukan.", "Reservation not found."));
      reservations.remove(row.id);
      return noContent();
    }),

    http.get(`${base}/warehouse/movements`, ({ request }) => {
      const guard = requireAuth(request, "inventory.stock.read");
      if (guard.response) return guard.response;
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const search = q.search?.toLowerCase();
      const rows = movements.where(
        (m) =>
          (!f.partId || m.partId === f.partId) &&
          (!f.branchId || m.branchId === f.branchId) &&
          (!f.type || m.type === f.type) &&
          (!f.store || m.store === f.store) &&
          (!f.from || m.date >= f.from) &&
          (!f.to || m.date <= `${f.to}T23:59:59`) &&
          (!search ||
            m.number.toLowerCase().includes(search) ||
            (m.refNumber ?? "").toLowerCase().includes(search) ||
            (m.counterparty?.name ?? "").toLowerCase().includes(search) ||
            (parts.find(m.partId)?.code ?? "").toLowerCase().includes(search) ||
            (parts.find(m.partId)?.name ?? "").toLowerCase().includes(search)),
      );
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "date:desc" }, { date: (m) => m.date, number: (m) => m.number });
      return ok(page, { pagination });
    }),

    /**
     * Barang masuk/keluar manual (`direction`), atau mutasi dari modul lain (`type`).
     * Satu dokumen = satu nomor; semua baris masuk atau ditolak bersama.
     */
    http.post(`${base}/warehouse/movements`, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.movement.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as {
        direction?: "in" | "out";
        type?: MovementType;
        branchId: string;
        store: Store;
        date?: string;
        counterparty?: Counterparty;
        refType?: string;
        refNumber?: string;
        note?: string;
        lines: { partId: string; qty: string; unitCost?: string }[];
      };
      if (!canActOn(guard.user, body.branchId)) return fail(403, "forbidden", s("Anda hanya bisa mencatat mutasi di cabang Anda sendiri.", "You can only record movements at your own branch."));
      const type: MovementType | undefined = body.type ?? (body.direction === "in" ? "MANUAL_IN" : body.direction === "out" ? "MANUAL_OUT" : undefined);
      if (!type || type === "OPENING") return invalid({ direction: [s("Arah mutasi tidak valid.", "Invalid movement direction.")] });
      if (!STORES.includes(body.store)) return invalid({ store: [s("Gudang tidak valid.", "Invalid store.")] });
      if (body.direction) {
        if (!body.counterparty?.name?.trim()) return invalid({ "counterparty.name": [s("Asal/tujuan wajib diisi.", "Source/destination is required.")] });
        if (!MANUAL_KINDS[body.direction].includes(body.counterparty.kind)) return invalid({ "counterparty.kind": [s("Jenis asal/tujuan tidak valid.", "Invalid source/destination type.")] });
      }
      const branch = branches.find(body.branchId);
      const number = issueNumber("stockMovement", branch?.code ?? "") ?? "MV";
      const me = users.find(guard.user.id);
      const result = post(
        { type, branchId: body.branchId, store: body.store, date: body.date ? new Date(body.date).toISOString() : undefined, number, refType: body.refType, refNumber: body.refNumber, counterparty: body.counterparty, note: body.note, lines: body.lines ?? [] },
        { id: guard.user.id, name: me?.name ?? guard.user.name },
        s,
      );
      return Array.isArray(result) ? created(result) : postError(result);
    }),
  ];
}
