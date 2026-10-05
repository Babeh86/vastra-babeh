/**
 * /warehouse/opnames — Draft → Counting → Review → Posted (atau Cancelled).
 * Snapshot qty diambil saat dibuat; posting menghasilkan ADJUST = fisik − qty saat posting.
 * Gudang tidak dibekukan: detail mengembalikan part yang bergerak sejak snapshot sebagai peringatan.
 */
import { conflict, created, fail, http, invalid, notFound, ok, readListQuery, requireAuth, say, type DemoUser, type Say } from "@ozwals/mock-server";
import { compareDecimal, multiplyDecimal, roundDecimal, subtractDecimal } from "@ozwals/utils";
import { branches } from "../master/branches.mock";
import { parts } from "../master/parts.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { STORES, type Store } from "./ledger";
import { branchOf, canActOn, pageOf, postError } from "./inventory.mock";
import { balances, movements, opnames, post, qtyOf, type OpnameRow, type Stamp } from "./state";

const stampOf = (user: DemoUser): Stamp => ({ userId: user.id, userName: users.find(user.id)?.name ?? user.name, at: new Date().toISOString() });
const isQty = (v: unknown) => typeof v === "string" && /^\d+(\.\d+)?$/.test(v);

function withWarnings(row: OpnameRow) {
  const ids = new Set(row.lines.map((l) => l.partId));
  const moved = new Set(movements.where((m) => m.branchId === row.branchId && m.store === row.store && m.date > row.snapshotAt && ids.has(m.partId) && m.refNumber !== row.number).map((m) => m.partId));
  return { ...row, movedSinceSnapshot: row.status === "posted" || row.status === "cancelled" ? [] : [...moved] };
}

export function opnameHandlers(base: string) {
  const url = `${base}/warehouse/opnames`;
  const load = (s: Say, id: string) => opnames.find(id) ?? notFound(s("Opname tidak ditemukan.", "Stock count not found."));
  const guardBranch = (s: Say, user: DemoUser, row: OpnameRow) =>
    canActOn(user, row.branchId) ? null : fail(403, "forbidden", s("Hanya gudang cabang ini yang bisa mengubah opname.", "Only this branch's warehouse can change the stock count."));

  function transition(action: string, from: OpnameRow["status"][], to: OpnameRow["status"]) {
    return http.post(`${url}/:id/${action}`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.opname.write");
      if (guard.response) return guard.response;
      const row = load(s, String(params.id));
      if (row instanceof Response) return row;
      const denied = guardBranch(s, guard.user, row);
      if (denied) return denied;
      if (!from.includes(row.status)) return conflict("invalid_status", s("Status opname tidak memungkinkan tindakan ini.", "The stock count's status does not allow this action."));
      if (to === "review" && !row.lines.some((l) => l.countedQty !== null)) return conflict("nothing_counted", s("Belum ada baris yang dihitung.", "No line has been counted yet."));
      return ok(withWarnings(opnames.update(row.id, { status: to })!));
    });
  }

  return [
    http.get(url, ({ request }) => {
      const guard = requireAuth(request, "warehouse.opname.read");
      if (guard.response) return guard.response;
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const own = branchOf(guard.user);
      const rows = opnames.where((o) => (!f.status || o.status === f.status) && (!f.branchId || o.branchId === f.branchId) && (!f.mine || !own || o.branchId === own));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (o) => o.createdAt, number: (o) => o.number });
      return ok(page, { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request, "warehouse.opname.read");
      if (guard.response) return guard.response;
      const row = load(say(request), String(params.id));
      return row instanceof Response ? row : ok(withWarnings(row));
    }),

    http.post(url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.opname.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as { branchId: string; store: Store; categoryId?: string; locationName?: string };
      const branch = branches.find(body.branchId);
      if (!branch) return invalid({ branchId: [s("Cabang wajib dipilih.", "Branch is required.")] });
      if (!STORES.includes(body.store)) return invalid({ store: [s("Gudang tidak valid.", "Invalid store.")] });
      if (!canActOn(guard.user, body.branchId)) return fail(403, "forbidden", s("Anda hanya bisa membuat opname di cabang Anda.", "You can only create a stock count at your own branch."));
      if (opnames.where((o) => o.branchId === body.branchId && o.store === body.store && (o.status === "draft" || o.status === "counting" || o.status === "review")).length) {
        return conflict("opname_open", s("Masih ada opname yang berjalan untuk gudang ini.", "A stock count is already open for this store."));
      }
      // Part dengan saldo di gudang itu; dengan filter kategori, semua part aktif kategori itu ikut (termasuk yang nol).
      const withStock = new Set(balances.where((b) => b.branchId === body.branchId && b.store === body.store && compareDecimal(b.qty, "0") !== 0).map((b) => b.partId));
      const lines = parts
        .all()
        .filter((p) => (body.categoryId ? p.categoryId === body.categoryId && (p.status === "aktif" || withStock.has(p.id)) : withStock.has(p.id)))
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((p) => ({ partId: p.id, systemQty: qtyOf(p.id, body.branchId, body.store), countedQty: null }));
      if (!lines.length) return invalid({ branchId: [s("Tidak ada part untuk dihitung di gudang ini.", "There are no parts to count in this store.")] });
      const now = new Date().toISOString();
      const row = opnames.insert({
        number: issueNumber("stockOpname", branch.code) ?? "OPN",
        branchId: body.branchId,
        store: body.store,
        categoryId: body.categoryId || undefined,
        locationName: body.locationName || undefined,
        status: "draft",
        lines,
        snapshotAt: now,
        created: stampOf(guard.user),
        createdAt: now,
      } as Omit<OpnameRow, "id">);
      return created(withWarnings(row));
    }),

    http.put(`${url}/:id/counts`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.opname.write");
      if (guard.response) return guard.response;
      const row = load(s, String(params.id));
      if (row instanceof Response) return row;
      const denied = guardBranch(s, guard.user, row);
      if (denied) return denied;
      if (row.status !== "draft" && row.status !== "counting") return conflict("invalid_status", s("Hitungan hanya bisa diubah saat Draft atau Dihitung.", "Counts can only change while Draft or Counting."));
      const counts = (await request.json()) as { partId: string; countedQty: string | null; note?: string }[];
      const errors: Record<string, string[]> = {};
      counts.forEach((c, i) => {
        if (c.countedQty !== null && c.countedQty !== "" && !isQty(c.countedQty)) errors[`${i}.countedQty`] = [s("Qty fisik tidak valid.", "Invalid counted qty.")];
      });
      if (Object.keys(errors).length) return invalid(errors);
      const byPart = new Map(counts.map((c) => [c.partId, c]));
      const lines = row.lines.map((l) => {
        const c = byPart.get(l.partId);
        return c ? { ...l, countedQty: c.countedQty === "" ? null : c.countedQty, note: c.note || undefined } : l;
      });
      return ok(withWarnings(opnames.update(row.id, { lines, status: "counting" })!));
    }),

    transition("start", ["draft"], "counting"),
    transition("review", ["counting"], "review"),
    transition("reopen", ["review"], "counting"),

    http.post(`${url}/:id/post`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.opname.write");
      if (guard.response) return guard.response;
      const row = load(s, String(params.id));
      if (row instanceof Response) return row;
      const denied = guardBranch(s, guard.user, row);
      if (denied) return denied;
      if (row.status !== "review") return conflict("invalid_status", s("Opname harus di tahap Review sebelum diposting.", "The stock count must be in Review before posting."));
      const adjust = row.lines
        .filter((l) => l.countedQty !== null)
        .map((l) => ({ partId: l.partId, qty: roundDecimal(subtractDecimal(l.countedQty!, qtyOf(l.partId, row.branchId, row.store)) ?? "0", 4) ?? "0" }))
        .filter((a) => compareDecimal(a.qty, "0") !== 0);
      if (adjust.length) {
        const result = post(
          { type: "ADJUST", branchId: row.branchId, store: row.store, number: row.number, refType: "stockOpname", refNumber: row.number, note: s("Selisih stock opname", "Stock count difference"), lines: adjust },
          { id: guard.user.id, name: stampOf(guard.user).userName },
          s,
        );
        if (!Array.isArray(result)) return postError(result);
      }
      const adjustments = adjust.map((a) => ({ ...a, value: roundDecimal(multiplyDecimal(a.qty, parts.find(a.partId)?.avgPrice ?? "0") ?? "0", 2) ?? "0" }));
      return ok(withWarnings(opnames.update(row.id, { status: "posted", posted: stampOf(guard.user), adjustments })!));
    }),

    transition("cancel", ["draft", "counting", "review"], "cancelled"),
  ];
}
