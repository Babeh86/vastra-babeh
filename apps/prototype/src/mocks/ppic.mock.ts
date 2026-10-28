/**
 * Backend palsu /ppic/* — Order Request, BOM/routing, MRP, Work Order, jadwal & beban mesin.
 * Kontrak di features/ppic/ppic.api.ts. Data dari koleksi ERP (mocks/erp/state) yang terhubung
 * ke master & SO Engineering nyata. Peran PPIC (Jakarta).
 */
import { conflict, created, http, invalid, notFound, ok, readListQuery, requireAuth, say, type Say } from "@ozwals/mock-server";
import { compareDecimal } from "@ozwals/utils";
import { pageOf } from "./inventory/inventory.mock";
import { qtyOf, reservedQty, availableQty, post } from "./inventory/state";
import { parts } from "./master/parts.mock";
import { machines } from "./master/machines.mock";
import { uoms, categories } from "./master/references.mock";
import { branches, BRANCH_JAKARTA } from "./master/branches.mock";
import { issueNumber } from "./settings.mock";
import { orderRequests, ppicWorkOrders, ppicRevisions, purchaseOrders, purchaseRequests, bonPengambilan, productionWorkOrders, materialReturns } from "./erp/state";
import { applyMrp, shortageCountOf } from "./erp/mrp";
import { capacityHoursFor, defaultCalendar, effectiveHoursPerDay, nextWorkingDay, workDaysInMonth } from "./erp/calendar";
import { getSetting } from "./settings.mock";
import type { WorkCalendar } from "@/features/settings/settings.api";
import { withLoads as computeLoads } from "./erp/ppic";
import {
  type BomBody, type BomLine, type RoutingBody, type RoutingOp, type MachineLoad,
  type ScheduleTask, type MaterialNeed, type GoodsRow, type WoProgress, type WoProgressOp, type BonPreview, type BonPreviewLine,
  ORDER_REQUEST_STATUSES, WORK_ORDER_STATUSES,
} from "@/features/ppic/ppic.api";
import { releaseWorkOrdersFor, startProductionFor, createBonPengambilanFor } from "./erp/link";

const num = (v: string | undefined) => (v ?? "").trim();

/** Penerimaan terjadwal: qty pada PO yang sudah dikirim / diterima sebagian. */
function incomingOf(partCode: string): string {
  const qty = purchaseOrders
    .all()
    .filter((po) => po.status === "sent" || po.status === "partial")
    .flatMap((po) => po.lines.filter((l) => l.partCode === partCode).map((l) => l.qty));
  return String(qty.reduce((n, q) => n + Number(q || 0), 0));
}

/** Validasi BOM: qty > 0, scrap 0–100, tidak ada siklus induk = anak. */
function validateBom(lines: BomLine[], s: Say): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (!lines.length) errors.lines = [s("BOM minimal satu baris.", "The BOM needs at least one line.")];
  const ids = new Set(lines.map((l) => l.id));
  lines.forEach((l, i) => {
    if (!l.name?.trim()) errors[`lines.${i}.name`] = [s("Nama wajib diisi.", "Name is required.")];
    if (!/^\d+(\.\d+)?$/.test(num(l.qtyPer)) || compareDecimal(num(l.qtyPer), "0") !== 1)
      errors[`lines.${i}.qtyPer`] = [s("Qty harus lebih dari 0.", "Qty must be greater than 0.")];
    const scrap = num(l.scrapPct || "0");
    if (!/^\d+(\.\d+)?$/.test(scrap) || Number(scrap) > 100)
      errors[`lines.${i}.scrapPct`] = [s("Scrap 0–100%.", "Scrap must be 0–100%.")];
    const factor = num(l.useFactor || "1");
    if (!/^\d+(\.\d+)?$/.test(factor) || compareDecimal(factor, "0") !== 1)
      errors[`lines.${i}.useFactor`] = [s("Faktor UoM harus lebih dari 0.", "UoM factor must be greater than 0.")];
    if (l.parentId && (l.parentId === l.id || !ids.has(l.parentId)))
      errors[`lines.${i}.parentId`] = [s("Induk BOM tidak valid.", "Invalid BOM parent.")];
  });
  return errors;
}

/** Rapikan input BOM; angka MRP dihitung terpisah oleh `applyMrp`. */
function normalizeBom(lines: BomLine[]): BomLine[] {
  return lines.map((l, i) => {
    const qtyPer = num(l.qtyPer);
    const scrap = num(l.scrapPct || "0");
    const part = l.partId ? parts.find(l.partId) : undefined;
    return {
      ...l,
      qtyPer,
      scrapPct: scrap,
      useFactor: num(l.useFactor || "1"),
      uom: part ? (uoms.find(part.uomId)?.code ?? l.uom) : l.uom,
      code: part?.code ?? l.code,
      name: part?.name ?? l.name,
      id: l.id || `bom-${Date.now()}-${i}`,
    } as BomLine;
  });
}

/** Validasi routing: setup/run/queue/wait ≥ 0, operator ≥ 1, mesin & nama wajib. */
function validateRouting(ops: RoutingOp[], s: Say): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (!ops.length) errors.ops = [s("Routing minimal satu operasi.", "The routing needs at least one operation.")];
  const numOk = (v: string) => /^\d+(\.\d+)?$/.test(num(v));
  ops.forEach((o, i) => {
    if (!o.name?.trim()) errors[`ops.${i}.name`] = [s("Nama operasi wajib diisi.", "Operation name is required.")];
    if (!o.machineName?.trim()) errors[`ops.${i}.machineName`] = [s("Work center wajib dipilih.", "A work center is required.")];
    (["setupMin", "runMinPerUnit", "queueMin", "waitMin"] as const).forEach((k) => {
      if (!numOk(o[k])) errors[`ops.${i}.${k}`] = [s("Angka tidak valid.", "Invalid number.")];
    });
    if (!Number.isFinite(Number(o.operators)) || Number(o.operators) < 1) errors[`ops.${i}.operators`] = [s("Operator minimal 1.", "At least one operator.")];
  });
  return errors;
}

function normalizeRouting(ops: RoutingOp[]): RoutingOp[] {
  return ops
    .slice()
    .sort((a, b) => a.seq - b.seq)
    .map((o, i) => {
      const machine = machines.find(o.machineId ?? "") ?? machines.all().find((m) => m.name === o.machineName);
      return {
        ...o,
        id: o.id || `op-${Date.now()}-${i}`,
        seq: (i + 1) * 10,
        machineId: machine?.id ?? o.machineId,
        machineName: machine?.name ?? o.machineName,
        setupMin: num(o.setupMin || "0"),
        runMinPerUnit: num(o.runMinPerUnit || "0"),
        queueMin: num(o.queueMin || "0"),
        waitMin: num(o.waitMin || "0"),
        operators: Math.max(1, Math.round(Number(o.operators || 1))),
      } as RoutingOp;
    });
}

/** Kalender kerja aktif (Settings → Kalender kerja). */
function calendarOf(): WorkCalendar {
  return getSetting<WorkCalendar>("calendar") ?? defaultCalendar();
}

/** Beban & kapasitas per mesin dari routing semua Order Request yang masih berjalan. */
function computeMachineLoad(): MachineLoad[] {
  const cal = calendarOf();
  const month = new Date().toISOString().slice(0, 7);
  const load = new Map<string, number>();
  for (const r of orderRequests.where((x) => x.status !== "done")) {
    for (const op of r.routing) {
      const key = machines.find(op.machineId ?? "")?.id ?? op.machineName;
      load.set(key, (load.get(key) ?? 0) + Number(op.loadHours || 0));
    }
  }
  return machines
    .all()
    .map((m) => {
      const capacity = capacityHoursFor(m, cal, month);
      const hours = load.get(m.id) ?? 0;
      const pct = capacity > 0 ? (hours / capacity) * 100 : 0;
      return {
        id: m.id,
        name: m.name,
        loadHours: hours.toFixed(1),
        capacityHours: capacity.toFixed(1),
        loadPct: pct.toFixed(1),
        overload: pct > 100,
      };
    })
    .filter((m) => Number(m.loadHours) > 0);
}

/** Baris Inventory Control untuk satu part pada gudang tertentu. */
function goodsRow(p: ReturnType<typeof parts.all>[number], store: "stock" | "fg"): GoodsRow {
  const qty = qtyOf(p.id, BRANCH_JAKARTA, store);
  const minQty = p.minQty[BRANCH_JAKARTA] ?? "0";
  return {
    partId: p.id,
    code: p.code,
    name: p.name,
    uom: uoms.find(p.uomId)?.code ?? p.uomId,
    qty,
    reserved: reservedQty(p.id, BRANCH_JAKARTA),
    available: store === "stock" ? availableQty(p.id, BRANCH_JAKARTA, "stock") : qty,
    minQty,
    belowMin: compareDecimal(qty, minQty) === -1,
    avgPrice: p.avgPrice,
  };
}

/** Jadwal per operasi: WO diratakan ke tanggal rencana, jam dari routing, mulai pada jam kerja. */
function computeScheduleTasks(): ScheduleTask[] {
  const cal = calendarOf();
  const tasks: ScheduleTask[] = [];
  for (const w of ppicWorkOrders.all()) {
    const or = orderRequests.find(w.orderRequestId);
    if (!or || w.status === "closed") continue;
    const prod = productionWorkOrders.all().find((p) => p.number === w.number);
    // Mulai pada hari kerja; jam mulai mengikuti shift pertama (00:00 + 0) bila 24 jam.
    const startDay = nextWorkingDay(cal, w.planStart);
    const startHour = cal.shiftsPerDay >= 3 ? 0 : 8;
    let cursor = new Date(`${startDay}T${String(startHour).padStart(2, "0")}:00:00`).getTime();
    for (const op of or.routing) {
      const hours = Number(op.loadHours || 0);
      const start = cursor;
      const end = start + Math.max(1, hours) * 3_600_000;
      cursor = end;
      const pop = prod?.operations.find((o) => o.seq === op.seq);
      tasks.push({
        woId: w.id,
        woNumber: w.number,
        orderNumber: or.number,
        subAssembly: w.subAssembly,
        customerName: or.customerName,
        machineId: op.machineId ?? "",
        machineName: op.machineName,
        opName: op.name,
        seq: op.seq,
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
        hours,
        status: pop?.status ?? (w.status === "done" ? "done" : "none"),
        qtyTarget: w.qty,
        qtyGood: pop?.qtyGood ?? "0",
        qtyReject: pop?.qtyReject ?? "0",
      });
    }
  }
  return tasks;
}

/** Kebutuhan material: kekurangan dari MRP WO + stok di bawah minimum. */
function computeMaterialNeeds(): MaterialNeed[] {
  const byPart = new Map<string, { wo: string[]; min: string }>();
  for (const or of orderRequests.where((r) => r.status !== "done")) {
    const lines = applyMrp(or.bom, { branchId: BRANCH_JAKARTA, needDate: or.dueDate, incoming: incomingOf });
    for (const l of lines) {
      if (l.type !== "buy" || !l.partId || Number(l.shortage) <= 0) continue;
      const cur = byPart.get(l.partId) ?? { wo: [], min: "0" };
      cur.wo.push(`${or.number} · ${or.productName}`);
      cur.min = l.minOrderQty;
      byPart.set(l.partId, cur);
    }
  }
  const active = parts.all().filter((p) => p.status === "aktif");
  for (const p of active) {
    const minQty = p.minQty[BRANCH_JAKARTA] ?? "0";
    const onHand = qtyOf(p.id, BRANCH_JAKARTA, "stock");
    if (compareDecimal(onHand, minQty) !== -1) continue;
    const cur = byPart.get(p.id) ?? { wo: [], min: p.moq ?? "1" };
    byPart.set(p.id, cur);
  }

  const needs: MaterialNeed[] = [];
  for (const [partId, agg] of byPart) {
    const p = parts.find(partId);
    if (!p) continue;
    const onHand = qtyOf(p.id, BRANCH_JAKARTA, "stock");
    const minQty = p.minQty[BRANCH_JAKARTA] ?? "0";
    const woShortage = String(
      orderRequests
        .where((r) => r.status !== "done")
        .flatMap((r) => r.bom)
        .filter((l) => l.partId === partId && l.type === "buy")
        .reduce((n, l) => n + Number(l.shortage || 0), 0),
    );
    const belowMin = compareDecimal(onHand, minQty) === -1
      ? (Number(minQty) - Number(onHand)).toFixed(0)
      : "0";
    const suggested = String(Math.max(Number(woShortage), Number(belowMin)));
    if (Number(suggested) <= 0) continue;
    needs.push({
      partId,
      partCode: p.code,
      partName: p.name,
      uom: uoms.find(p.uomId)?.code ?? p.uomId,
      onHand,
      minQty,
      woShortage,
      belowMin,
      suggested,
      lastBuyPrice: p.lastBuyPrice,
      sources: agg.wo.length ? agg.wo : ["stok minimum"],
    });
  }
  return needs.sort((a, b) => Number(b.suggested) - Number(a.suggested));
}

/** Tracking produksi aktual satu WO. */
function computeWoProgress(w: ReturnType<typeof ppicWorkOrders.all>[number]): WoProgress {
  const or = orderRequests.find(w.orderRequestId);
  const prod = productionWorkOrders.all().find((p) => p.number === w.number);
  const routing = or?.routing ?? [];
  const operations: WoProgressOp[] = routing.map((op) => {
    const pop = prod?.operations.find((o) => o.seq === op.seq);
    return {
      seq: op.seq,
      name: op.name,
      machineName: op.machineName,
      status: pop?.status ?? "pending",
      qtyIn: pop?.qtyIn ?? w.qty,
      qtyGood: pop?.qtyGood ?? "0",
      qtyReject: pop?.qtyReject ?? "0",
      startedAt: pop?.startedAt,
      hours: Number(op.loadHours || 0),
    };
  });
  const qtyGood = prod?.qtyGood ?? (w.status === "done" || w.status === "closed" ? w.qty : w.qtyDone);
  const qtyReject = prod?.qtyReject ?? "0";
  const percent = Number(w.qty) > 0 ? Math.round((Number(qtyGood) / Number(w.qty)) * 100) : 0;
  const started = operations.find((o) => o.startedAt)?.startedAt;
  const materials = (or?.bom ?? [])
    .filter((l) => l.type === "buy")
    .map((l) => ({
      partCode: l.code,
      partName: l.name,
      required: l.shortage && Number(l.shortage) > 0 ? l.shortage : l.gross,
      issued: bonPengambilan.all().some((b) => b.woNumber === w.number && b.status === "approved" && b.lines.some((x) => x.partCode === l.code)) ? l.gross : "0",
      uom: l.uom,
    }));
  return {
    wo: w,
    orderNumber: or?.number ?? "—",
    customerName: or?.customerName ?? "—",
    productName: or?.productName ?? w.subAssembly,
    dueDate: or?.dueDate ?? w.planFinish,
    qtyTarget: w.qty,
    qtyGood,
    qtyReject,
    percent: Math.min(100, percent),
    startedAt: started,
    finishedAt: prod?.status === "done" ? w.planFinish : undefined,
    operations,
    materials,
  };
}

/** Pratinjau bon: kebutuhan bersih WO vs stok gudang, plus kekurangan untuk pembelian. */
function computeBonPreview(w: ReturnType<typeof ppicWorkOrders.all>[number]): BonPreview {
  const or = orderRequests.find(w.orderRequestId);
  const bom = (or?.bom ?? []).filter((l) => l.type === "buy");
  const existing = bonPengambilan.all().find((b) => b.woNumber === w.number && b.status !== "rejected");
  const lines: BonPreviewLine[] = bom.map((l) => {
    const part = parts.all().find((p) => p.code === l.code);
    const available = part ? availableQty(part.id, BRANCH_JAKARTA, "stock") : "0";
    const needed = Number(l.shortage) > 0 ? l.shortage : l.gross;
    const pickable = compareDecimal(available, needed) === -1 ? available : needed;
    const shortage = compareDecimal(available, needed) === -1 ? String(Math.max(0, Number(needed) - Number(available))) : "0";
    const status: BonPreviewLine["status"] = Number(shortage) <= 0 ? "ready" : Number(pickable) > 0 ? "partial" : "short";
    return {
      partId: part?.id,
      partCode: l.code,
      partName: l.name,
      uom: l.uom,
      needed,
      available,
      pickable: pickable === "0" ? "0" : pickable,
      shortage,
      status,
      lastBuyPrice: part?.lastBuyPrice ?? "0",
    };
  });
  const ready = lines.filter((l) => l.status === "ready").length;
  const partial = lines.filter((l) => l.status === "partial").length;
  const short = lines.filter((l) => l.status === "short").length;
  return {
    woId: w.id,
    woNumber: w.number,
    orderNumber: or?.number ?? "—",
    productName: or?.productName ?? w.subAssembly,
    qty: w.qty,
    dueDate: or?.dueDate ?? w.planFinish,
    branchId: BRANCH_JAKARTA,
    existingBon: existing ? { id: existing.id, number: existing.number, status: existing.status } : undefined,
    lines,
    summary: { lineCount: lines.length, ready, partial, short, canSubmit: lines.some((l) => Number(l.pickable) > 0) },
  };
}
export function ppicHandlers(base: string) {
  const url = `${base}/ppic`;
  return [
    http.get(`${url}/summary`, ({ request }) => {
      const g = requireAuth(request, "ppic.order.read");
      if (g.response) return g.response;
      const requests = orderRequests.all();
      const wos = ppicWorkOrders.all();
      const countBy = <T extends string>(rows: { status: T }[], statuses: readonly T[]) =>
        Object.fromEntries(statuses.map((s) => [s, rows.filter((r) => r.status === s).length]));
      return ok({
        openRequests: requests.filter((r) => r.status !== "done").length,
        bomPending: requests.filter((r) => r.status === "new" || r.status === "bom").length,
        mrpShortages: requests.reduce((n, r) => n + r.shortageCount, 0),
        releasedWorkOrders: wos.filter((w) => w.status === "released" || w.status === "in_progress")
          .length,
        overdue: requests.filter(
          (r) =>
            r.status !== "done" &&
            r.dueDate < new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
        ).length,
        requestStatusCounts: countBy(requests, ORDER_REQUEST_STATUSES),
        workOrderStatusCounts: countBy(wos, WORK_ORDER_STATUSES),
      });
    }),

    http.get(`${url}/order-requests`, ({ request }) => {
      const g = requireAuth(request, "ppic.order.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = orderRequests
        .all()
        .filter((r) => !q.filter?.status || r.status === q.filter.status)
        .filter((r) => q.filter?.overdue !== "1" || (r.status !== "done" && r.dueDate < new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)))
        .filter(
          (r) =>
            !q.search ||
            r.number.toLowerCase().includes(q.search) ||
            r.customerName.toLowerCase().includes(q.search) ||
            r.productName.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "number:asc" },
        { number: (r) => r.number, dueDate: (r) => r.dueDate, customerName: (r) => r.customerName },
      );
      return ok(page, { pagination });
    }),

    http.get(`${url}/order-requests/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.order.read");
      if (g.response) return g.response;
      const r = orderRequests.find(String(params.id));
      return r ? ok(r) : notFound(s("Order Request tidak ditemukan.", "Order request not found."));
    }),

    /** Jalankan MRP: gross-to-net + reservasi + safety stock + PO datang + lot sizing + lead time. */
    http.post(`${url}/order-requests/:id/mrp`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.mrp.write");
      if (g.response) return g.response;
      const r = orderRequests.find(String(params.id));
      if (!r) return notFound(s("Order Request tidak ditemukan.", "Order request not found."));
      if (!r.bom.length) return conflict("no_bom", s("BOM belum disiapkan.", "The BOM has not been prepared yet."));
      if (!r.routing.length) return conflict("no_routing", s("Routing belum disiapkan.", "The routing has not been prepared yet."));
      const lines = applyMrp(r.bom, { branchId: BRANCH_JAKARTA, needDate: r.dueDate, incoming: incomingOf });
      const shortageCount = shortageCountOf(lines);
      const next = { ...r, bom: lines, shortageCount, status: shortageCount > 0 ? ("mrp" as const) : ("ready" as const) };
      orderRequests.update(r.id, next);
      return ok(next);
    }),

    /**
     * Rilis Work Order — hanya setelah BOM + routing ada dan **material cukup** (ATP).
     * Alur: BOM → Routing → MRP → Release.
     */
    http.post(`${url}/order-requests/:id/plan`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.workorder.write");
      if (g.response) return g.response;
      const r = orderRequests.find(String(params.id));
      if (!r) return notFound(s("Order Request tidak ditemukan.", "Order request not found."));
      if (!r.bom.length) return conflict("no_bom", s("BOM belum disiapkan.", "The BOM has not been prepared yet."));
      if (!r.routing.length) return conflict("no_routing", s("Routing belum disiapkan.", "The routing has not been prepared yet."));
      if (r.status !== "mrp" && r.status !== "ready") return conflict("mrp_not_run", s("Jalankan MRP dulu sebelum merilis Work Order.", "Run MRP before releasing work orders."));
      const lines = applyMrp(r.bom, { branchId: BRANCH_JAKARTA, needDate: r.dueDate, incoming: incomingOf });
      const shortageCount = shortageCountOf(lines);
      if (shortageCount > 0) {
        orderRequests.update(r.id, { bom: lines, shortageCount, status: "mrp" });
        return conflict("material_short", s(`${shortageCount} material masih kurang — buat Purchase Request dulu.`, `${shortageCount} materials are still short — raise a purchase request first.`));
      }
      const next = { ...r, bom: lines, shortageCount: 0, status: "ready" as const };
      orderRequests.update(r.id, next);
      releaseWorkOrdersFor(next);
      return ok(next);
    }),

    /** Simpan BOM → revisi baru; revisi lama nonaktif (tetap tersimpan). */
    http.put(`${url}/order-requests/:id/bom`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.bom.write");
      if (g.response) return g.response;
      const r = orderRequests.find(String(params.id));
      if (!r) return notFound(s("Order Request tidak ditemukan.", "Order request not found."));
      const body = (await request.json()) as BomBody;
      const errors = validateBom(body.lines ?? [], s);
      if (Object.keys(errors).length) return invalid(errors);
      const lines = applyMrp(normalizeBom(body.lines ?? []), { branchId: BRANCH_JAKARTA, needDate: r.dueDate, incoming: incomingOf });
      const revision = r.bomRevision + 1;
      const next = { ...r, bom: lines, bomRevision: revision, shortageCount: shortageCountOf(lines), status: r.status === "new" ? ("bom" as const) : r.status };
      orderRequests.update(r.id, next);
      ppicRevisions.insert({ orderRequestId: r.id, kind: "bom", revision, at: new Date().toISOString(), by: g.user.name, note: body.note, bom: lines });
      return ok(next);
    }),

    /** Simpan routing → revisi baru; beban & bottleneck dihitung ulang. */
    http.put(`${url}/order-requests/:id/routing`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.routing.write");
      if (g.response) return g.response;
      const r = orderRequests.find(String(params.id));
      if (!r) return notFound(s("Order Request tidak ditemukan.", "Order request not found."));
      const body = (await request.json()) as RoutingBody;
      const errors = validateRouting(body.ops ?? [], s);
      if (Object.keys(errors).length) return invalid(errors);
      const ops = computeLoads(normalizeRouting(body.ops ?? []), Number(r.qty));
      const revision = r.routingRevision + 1;
      const next = { ...r, routing: ops, routingRevision: revision };
      orderRequests.update(r.id, next);
      ppicRevisions.insert({ orderRequestId: r.id, kind: "routing", revision, at: new Date().toISOString(), by: g.user.name, note: body.note, routing: ops });
      return ok(next);
    }),

    http.get(`${url}/order-requests/:id/revisions`, ({ request, params }) => {
      const g = requireAuth(request, "ppic.order.read");
      if (g.response) return g.response;
      const id = String(params.id);
      const rows = ppicRevisions.where((r) => r.orderRequestId === id).sort((a, b) => b.at.localeCompare(a.at));
      return ok(rows);
    }),

    http.get(`${url}/work-orders`, ({ request }) => {
      const g = requireAuth(request, "ppic.workorder.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = ppicWorkOrders
        .all()
        .filter((w) => !q.filter?.status || w.status === q.filter.status)
        .filter(
          (w) =>
            !q.search ||
            w.number.toLowerCase().includes(q.search) ||
            w.subAssembly.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "number:asc" },
        { number: (w) => w.number, planStart: (w) => w.planStart },
      );
      return ok(page, { pagination });
    }),

    http.get(`${url}/work-orders/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.workorder.read");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      return w ? ok(w) : notFound(s("Work Order tidak ditemukan.", "Work order not found."));
    }),

    /** Rilis WO ke Production — hanya bila material cukup (ATP) untuk order request-nya. */
    http.post(`${url}/work-orders/:id/release`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.workorder.write");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      if (!w) return notFound(s("Work Order tidak ditemukan.", "Work order not found."));
      const or = orderRequests.find(w.orderRequestId);
      if (or) {
        if (!or.bom.length) return conflict("no_bom", s("BOM belum disiapkan.", "The BOM has not been prepared yet."));
        const lines = applyMrp(or.bom, { branchId: BRANCH_JAKARTA, needDate: or.dueDate, incoming: incomingOf });
        const shortageCount = shortageCountOf(lines);
        if (shortageCount > 0) {
          orderRequests.update(or.id, { bom: lines, shortageCount, status: "mrp" });
          return conflict("material_short", s(`${shortageCount} material belum cukup — penuhi lewat Purchase Request / penerimaan gudang dulu.`, `${shortageCount} materials are not available — fulfil them via a purchase request / goods receipt first.`));
        }
        orderRequests.update(or.id, { bom: lines, shortageCount: 0 });
      }
      const next = { ...w, status: "released" as const, inventoryReady: true };
      ppicWorkOrders.update(w.id, next);
      // Dirilis → muncul di lantai pabrik (Production, 008).
      startProductionFor(next);
      return ok(next);
    }),

    /**
     * Pratinjau bon pengambilan: kebutuhan bersih WO, stok gudang, dan kekurangan.
     * PPIC memeriksa ini dulu sebelum mengirim bon ke gudang.
     */
    http.get(`${url}/work-orders/:id/bon-preview`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.control.read");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      if (!w) return notFound(s("Work Order tidak ditemukan.", "Work order not found."));
      return ok(computeBonPreview(w));
    }),

    /**
     * PPIC mengirim bon pengambilan ke gudang. `lines` opsional: qty yang disetujui PPIC
     * (boleh sebagian). Tanpa `lines`, dipakai qty yang tersedia di gudang.
     */
    http.post(`${url}/work-orders/:id/request-materials`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.control.write");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      if (!w) return notFound(s("Work Order tidak ditemukan.", "Work order not found."));
      const body = (await request.json().catch(() => ({}))) as { lines?: { partCode: string; qty: string }[] };
      const preview = computeBonPreview(w);
      if (preview.existingBon && preview.existingBon.status !== "rejected")
        return conflict("already_requested", s("Bon pengambilan untuk WO ini sudah ada.", "A picking slip for this WO already exists."));
      const chosen = (body.lines ?? [])
        .filter((l) => Number(l.qty) > 0)
        .map((l) => {
          const line = preview.lines.find((p) => p.partCode === l.partCode);
          if (!line) return null;
          // Tidak boleh melebihi yang bisa diambil dari stok.
          const qty = Math.min(Number(l.qty), Number(line.pickable));
          if (qty <= 0) return null;
          return { partCode: line.partCode, partName: line.partName, qty: String(qty), uom: line.uom };
        })
        .filter((l): l is { partCode: string; partName: string; qty: string; uom: string } => l !== null);
      const lines = chosen.length ? chosen : preview.lines.filter((l) => Number(l.pickable) > 0).map((l) => ({ partCode: l.partCode, partName: l.partName, qty: l.pickable, uom: l.uom }));
      if (!lines.length) return conflict("nothing_available", s("Tidak ada material yang tersedia di gudang — ajukan pembelian dulu.", "No material is available in the warehouse — raise a purchase request first."));
      const created = createBonPengambilanFor(w, "PPIC", lines);
      if (!created) return conflict("already_requested", s("Bon pengambilan untuk WO ini sudah ada.", "A picking slip for this WO already exists."));
      return ok(created);
    }),

    /** Beban mesin dihitung live dari routing Order Request aktif — ikut berubah saat routing diedit. */
    http.get(`${url}/schedule`, ({ request }) => {
      const g = requireAuth(request, "ppic.schedule.read");
      if (g.response) return g.response;
      const cal = calendarOf();
      return ok({ machines: computeMachineLoad(), calendar: { ...cal, workDaysInMonth: workDaysInMonth(cal, new Date().toISOString().slice(0, 7)), effectiveHoursPerDay: effectiveHoursPerDay(cal) } });
    }),

    /** Geser tanggal Work Order: operasi mengikuti karena jadwal diturunkan dari routing. */
    http.post(`${url}/work-orders/:id/reschedule`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.workorder.write");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      if (!w) return notFound(s("Work Order tidak ditemukan.", "Work order not found."));
      if (w.status === "closed" || w.status === "done") return conflict("invalid_status", s("Work Order yang sudah selesai tidak bisa dijadwalkan ulang.", "A finished work order cannot be rescheduled."));
      const body = (await request.json().catch(() => ({}))) as { planStart?: string; planFinish?: string };
      const errors: Record<string, string[]> = {};
      const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
      if (!isDate(body.planStart)) errors.planStart = [s("Tanggal mulai wajib.", "A start date is required.")];
      if (!isDate(body.planFinish)) errors.planFinish = [s("Tanggal selesai wajib.", "A finish date is required.")];
      if (isDate(body.planStart) && isDate(body.planFinish) && body.planFinish! < body.planStart!)
        errors.planFinish = [s("Selesai tidak boleh sebelum mulai.", "Finish cannot be before start.")];
      if (Object.keys(errors).length) return invalid(errors);
      const cal = calendarOf();
      const planStart = nextWorkingDay(cal, body.planStart!);
      const next = { ...w, planStart, planFinish: body.planFinish! };
      ppicWorkOrders.update(w.id, next);
      return ok({ ...next, previousStart: w.planStart, previousFinish: w.planFinish });
    }),

    /** Jadwal per operasi WO — kalender & diagram alur produksi. */
    http.get(`${url}/schedule/tasks`, ({ request }) => {
      const g = requireAuth(request, "ppic.schedule.read");
      if (g.response) return g.response;
      return ok({ tasks: computeScheduleTasks() });
    }),

    // ── Bon pengambilan bahan (PPIC → Gudang) ──
    http.get(`${url}/bons`, ({ request }) => {
      const g = requireAuth(request, "ppic.control.read");
      if (g.response) return g.response;
      return ok(
        bonPengambilan
          .all()
          .filter((b) => b.projectNumber && ppicWorkOrders.all().some((w) => w.number === b.woNumber))
          .map((b) => ({
            id: b.id,
            number: b.number,
            woNumber: b.woNumber,
            projectNumber: b.projectNumber,
            branchId: b.branchId,
            status: b.status,
            requestedBy: b.requestedBy,
            createdAt: b.createdAt,
            rejectedReason: b.rejectedReason,
            issuedAt: b.issuedAt,
            issuedBy: b.issuedBy,
            cancel: b.cancel,
            lines: b.lines.map((l) => ({ partCode: l.partCode, partName: l.partName, qty: l.qty, issuedQty: l.issuedQty })),
          })),
      );
    }),

    /** Detail satu bon + retur terkait. */
    http.get(`${url}/bons/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.control.read");
      if (g.response) return g.response;
      const b = bonPengambilan.find(String(params.id));
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      return ok({ ...b, returns: materialReturns.where((r) => r.bonId === b.id) });
    }),

    /** PPIC membatalkan bon selama gudang belum menyetujui. */
    http.post(`${url}/bons/:id/cancel`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.control.write");
      if (g.response) return g.response;
      const b = bonPengambilan.find(String(params.id));
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      if (b.status !== "submitted") return conflict("invalid_status", s("Bon yang sudah diproses gudang tidak bisa dibatalkan.", "A slip already processed by the warehouse cannot be cancelled."));
      const body = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!body.reason?.trim()) return invalid({ reason: [s("Alasan pembatalan wajib diisi.", "A cancellation reason is required.")] });
      return ok(bonPengambilan.update(b.id, { status: "cancelled", cancel: { reason: body.reason.trim(), by: g.user.name, at: new Date().toISOString() } }));
    }),

    /** Retur sisa bahan: dibuat PPIC, stok baru masuk setelah gudang menerima. */
    http.post(`${url}/bons/:id/returns`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.control.write");
      if (g.response) return g.response;
      const b = bonPengambilan.find(String(params.id));
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      if (b.status !== "approved") return conflict("invalid_status", s("Retur hanya untuk bon yang sudah disetujui gudang.", "Returns are only for slips approved by the warehouse."));
      const body = (await request.json().catch(() => ({}))) as { lines?: { partCode: string; qty: string }[]; note?: string };
      const errors: Record<string, string[]> = {};
      const already = (partCode: string) =>
        materialReturns
          .where((r) => r.bonId === b.id && r.status !== "cancelled")
          .flatMap((r) => r.lines)
          .filter((l) => l.partCode === partCode)
          .reduce((n, l) => n + Number(l.qty || 0), 0);
      const lines = (body.lines ?? []).filter((l) => Number(l.qty) > 0).map((l, i) => {
        const bonLine = b.lines.find((x) => x.partCode === l.partCode);
        const issued = Number(bonLine?.issuedQty ?? 0);
        const left = issued - already(l.partCode);
        if (!bonLine) errors[`lines.${i}.partCode`] = [s("Material tidak ada di bon ini.", "This material is not on the slip.")];
        else if (!/^\d+(\.\d+)?$/.test(l.qty) || Number(l.qty) > left) errors[`lines.${i}.qty`] = [s(`Maksimal ${Math.max(0, left)}.`, `At most ${Math.max(0, left)}.`)];
        return { partCode: l.partCode, partName: bonLine?.partName ?? l.partCode, qty: l.qty, uom: bonLine?.uom };
      });
      if (!lines.length) errors.lines = [s("Pilih minimal satu baris dengan qty.", "Choose at least one line with a qty.")];
      if (Object.keys(errors).length) return invalid(errors);
      const now = new Date();
      return created(materialReturns.insert({
        number: issueNumber("stockMovement", "JKT", now)?.replace(/^MV/, "RTR") ?? `RTR/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${String(materialReturns.all().length + 1).padStart(4, "0")}`,
        bonId: b.id,
        bonNumber: b.number,
        woNumber: b.woNumber,
        projectNumber: b.projectNumber,
        branchId: b.branchId,
        status: "submitted",
        lines,
        note: body.note?.trim() || undefined,
        requestedBy: g.user.name,
        createdAt: now.toISOString(),
      }));
    }),

    http.get(`${url}/returns`, ({ request }) => {
      const g = requireAuth(request, "ppic.control.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      return ok(materialReturns.all().filter((r) => !q.filter?.status || r.status === q.filter.status));
    }),

    /** Gudang cabang menerima retur → stok masuk kembali. */
    http.post(`${url}/returns/:id/receive`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const r = materialReturns.find(String(params.id));
      if (!r) return notFound(s("Retur tidak ditemukan.", "Return not found."));
      if (r.status !== "submitted") return conflict("invalid_status", s("Retur sudah diproses.", "The return is already processed."));
      const actor = { id: g.user.id, name: g.user.name };
      const lines = r.lines
        .map((l) => {
          const part = parts.all().find((p) => p.code === l.partCode);
          return part ? { partId: part.id, qty: l.qty } : null;
        })
        .filter((l): l is { partId: string; qty: string } => l !== null);
      if (lines.length) {
        const result = post(
          { type: "MANUAL_IN", branchId: r.branchId, store: "stock", number: r.number, refType: "materialReturn", refNumber: r.number, counterparty: { kind: "production", name: "Produksi" }, note: r.note, lines },
          actor,
          s,
        );
        if (!Array.isArray(result)) return conflict(result.code, result.message);
      }
      return ok(materialReturns.update(r.id, { status: "received", receivedAt: new Date().toISOString(), receivedBy: g.user.name }));
    }),

    http.post(`${url}/returns/:id/cancel`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.control.write");
      if (g.response) return g.response;
      const r = materialReturns.find(String(params.id));
      if (!r) return notFound(s("Retur tidak ditemukan.", "Return not found."));
      if (r.status !== "submitted") return conflict("invalid_status", s("Retur yang sudah diterima tidak bisa dibatalkan.", "A received return cannot be cancelled."));
      const body = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!body.reason?.trim()) return invalid({ reason: [s("Alasan wajib diisi.", "A reason is required.")] });
      return ok(materialReturns.update(r.id, { status: "cancelled", cancel: { reason: body.reason.trim(), by: g.user.name, at: new Date().toISOString() } }));
    }),

    // ── Kebutuhan material: kekurangan WO + stok di bawah minimum ──
    http.get(`${url}/material-needs`, ({ request }) => {
      const g = requireAuth(request, "ppic.mrp.read");
      if (g.response) return g.response;
      return ok(computeMaterialNeeds());
    }),

    /** PPIC mengajukan Purchase Request ke Purchasing untuk material yang dipilih. */
    http.post(`${url}/purchase-requests`, async ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.mrp.write");
      if (g.response) return g.response;
      const body = (await request.json().catch(() => ({}))) as {
        partIds?: string[];
        lines?: { partCode: string; qty: string }[];
        woNumber?: string;
        urgency?: "urgent" | "medium" | "standard";
      };
      const urgency = body.urgency ?? "medium";
      const leadDays = urgency === "urgent" ? 2 : urgency === "medium" ? 7 : 21;
      const ids = new Set(body.partIds ?? []);
      const explicit = (body.lines ?? []).filter((l) => l.partCode && Number(l.qty) > 0);
      // Dua jalur: dari daftar kebutuhan (partIds) atau dari bon pengambilan (lines + woNumber).
      const fromNeeds = computeMaterialNeeds().filter((n) => ids.has(n.partId) && Number(n.suggested) > 0);
      const lines = explicit.length
        ? explicit.map((l, i) => {
            const part = parts.all().find((p) => p.code === l.partCode);
            const price = part?.lastBuyPrice ?? "0";
            return {
              id: `pl-bon-${Date.now()}-${i}`,
              partCode: l.partCode,
              partName: part?.name ?? l.partCode,
              uom: part ? (uoms.find(part.uomId)?.code ?? part.uomId) : "PCS",
              qty: l.qty,
              unitPrice: price,
              total: String(Math.round(Number(price) * Number(l.qty))),
            };
          })
        : fromNeeds.map((n, i) => {
            const part = parts.find(n.partId);
            const price = part?.lastBuyPrice ?? "0";
            return {
              id: `pl-ppic-${Date.now()}-${i}`,
              partCode: n.partCode,
              partName: n.partName,
              uom: n.uom,
              qty: n.suggested,
              unitPrice: price,
              total: String(Math.round(Number(price) * Number(n.suggested))),
            };
          });
      if (!lines.length) return invalid({ partIds: [s("Pilih minimal satu material yang kurang.", "Select at least one short material.")] });
      const neededBy = new Date(Date.now() + leadDays * 86_400_000).toISOString().slice(0, 10);
      const row = purchaseRequests.insert({
        number: issueNumber("purchaseRequest", "JKT") ?? "PR",
        origin: "ppic",
        originLabel: (body.woNumber
          ? s(`PPIC — kekurangan bahan ${body.woNumber}`, `PPIC — material shortage for ${body.woNumber}`)
          : s("PPIC — kebutuhan material", "PPIC — material needs")) + ` · ${urgency === "urgent" ? s("Mendesak", "Urgent") : urgency === "medium" ? s("Segera", "Soon") : s("Standar", "Standard")}`,
        destinationLabel: branches.find(BRANCH_JAKARTA)?.name ?? "Jakarta",
        destinationBranchId: BRANCH_JAKARTA,
        neededBy,
        status: "waiting",
        lines,
        quotes: [],
        priceHistory: [],
        recommendedVendorId: undefined,
      });
      return created({ id: row.id, number: row.number });
    }),

    // ── Inventory Control PPIC: bahan baku & barang jadi ──
    http.get(`${url}/goods`, ({ request }) => {
      const g = requireAuth(request, "ppic.control.read");
      if (g.response) return g.response;
      const active = parts.all().filter((p) => p.status === "aktif");
      const fgIds = new Set(categories.all().filter((c) => c.code === "FG").map((c) => c.id));
      const raw = active.filter((p) => !fgIds.has(p.categoryId)).map((p) => goodsRow(p, "stock"));
      const finished = active.filter((p) => fgIds.has(p.categoryId)).map((p) => goodsRow(p, "fg"));
      return ok({
        raw,
        finished,
        summary: {
          rawBelowMin: raw.filter((r) => r.belowMin).length,
          finishedBelowMin: finished.filter((r) => r.belowMin).length,
          rawOpenOrders: purchaseOrders.all().filter((po) => po.status === "sent" || po.status === "partial").length,
        },
      });
    }),

    /** Tracking produksi satu WO: operasi aktual + material keluar. */
    http.get(`${url}/work-orders/:id/progress`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.workorder.read");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      if (!w) return notFound(s("Work Order tidak ditemukan.", "Work order not found."));
      return ok(computeWoProgress(w));
    }),
  ];
}
