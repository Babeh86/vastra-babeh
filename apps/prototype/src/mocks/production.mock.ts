/**
 * Backend palsu /production/* — Work Order di lantai pabrik, progres operasi, kendala mesin.
 * Kontrak di features/production/production.api.ts. Data dari koleksi ERP (dari Order Request PPIC).
 * Aturan: operasi berurutan, qty baik+reject ≤ qty masuk.
 */
import {
  conflict,
  http,
  invalid,
  notFound,
  ok,
  readListQuery,
  requireAuth,
  say,
} from "@ozwals/mock-server";
import { pageOf } from "./inventory/inventory.mock";
import { machineStates, productionWorkOrders } from "./erp/state";
import { createBonSimpanFor } from "./erp/link";
import type { ProductionWorkOrder } from "@/features/production/production.api";

export function productionHandlers(base: string) {
  const url = `${base}/production`;
  const findOp = (opId: string) => {
    for (const wo of productionWorkOrders.all()) {
      const o = wo.operations.find((x) => x.id === opId);
      if (o) return { wo, o };
    }
    return undefined;
  };
  const saveWo = (wo: ProductionWorkOrder) => {
    productionWorkOrders.update(wo.id, wo);
    return wo;
  };

  return [
    http.get(`${url}/summary`, ({ request }) => {
      const g = requireAuth(request, "production.progress.read");
      if (g.response) return g.response;
      const ms = machineStates.all();
      const wos = productionWorkOrders.all();
      return ok({
        running: ms.filter((m) => m.state === "running").length,
        stopped: ms.filter((m) => m.state === "down").length,
        todayTarget: wos.reduce((n, w) => n + Number(w.qtyTarget), 0),
        todayActual: wos.reduce((n, w) => n + Number(w.qtyGood), 0),
      });
    }),

    http.get(`${url}/work-orders`, ({ request }) => {
      const g = requireAuth(request, "production.progress.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = productionWorkOrders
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
        { number: (w) => w.number, dueDate: (w) => w.dueDate },
      );
      return ok(page, { pagination });
    }),

    http.get(`${url}/work-orders/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "production.progress.read");
      if (g.response) return g.response;
      const w = productionWorkOrders.find(String(params.id));
      return w ? ok(w) : notFound(s("Work Order tidak ditemukan.", "Work order not found."));
    }),

    http.post(`${url}/operations/:id/start`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "production.progress.write");
      if (g.response) return g.response;
      const found = findOp(String(params.id));
      if (!found) return notFound(s("Operasi tidak ditemukan.", "Operation not found."));
      const { wo, o } = found;
      if (wo.operations.filter((x) => x.seq < o.seq).some((x) => x.status !== "done"))
        return conflict(
          "sequence",
          s("Operasi sebelumnya belum selesai.", "The previous operation is not finished."),
        );
      const body = (await request.json().catch(() => ({}))) as { operators?: number };
      const nextOps = wo.operations.map((x) =>
        x.id === o.id
          ? {
              ...x,
              status: "running" as const,
              operators: body.operators ?? x.operators,
              startedAt: new Date().toISOString(),
            }
          : x,
      );
      const next = {
        ...wo,
        operations: nextOps,
        status: wo.status === "released" ? ("in_progress" as const) : wo.status,
      };
      saveWo(next);
      const mc = machineStates.all().find((m) => m.id === o.machineId);
      if (mc)
        machineStates.update(mc.id, {
          ...mc,
          state: "running",
          woNumber: wo.number,
          operationName: o.name,
          since: new Date().toISOString(),
          downtimeReason: undefined,
        });
      return ok(next);
    }),

    http.post(`${url}/operations/:id/pause`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "production.progress.write");
      if (g.response) return g.response;
      const found = findOp(String(params.id));
      if (!found) return notFound(s("Operasi tidak ditemukan.", "Operation not found."));
      const body = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!body.reason?.trim())
        return invalid({ reason: [s("Alasan wajib diisi.", "A reason is required.")] });
      const next = {
        ...found.wo,
        operations: found.wo.operations.map((x) =>
          x.id === found.o.id ? { ...x, status: "paused" as const } : x,
        ),
      };
      saveWo(next);
      return ok(next);
    }),

    http.post(`${url}/operations/:id/finish`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "production.progress.write");
      if (g.response) return g.response;
      const found = findOp(String(params.id));
      if (!found) return notFound(s("Operasi tidak ditemukan.", "Operation not found."));
      const { wo, o } = found;
      const body = (await request.json().catch(() => ({}))) as {
        qtyGood?: string;
        qtyReject?: string;
        rejectReason?: string;
      };
      const good = Number(body.qtyGood ?? 0);
      const reject = Number(body.qtyReject ?? 0);
      if (good < 0 || reject < 0)
        return invalid({
          qtyGood: [s("Jumlah tidak boleh negatif.", "Quantity cannot be negative.")],
        });
      if (good + reject > Number(o.qtyIn))
        return conflict(
          "over_qty",
          s("Qty baik + reject melebihi qty masuk.", "Good + reject exceeds the input quantity."),
        );
      if (reject > 0 && !body.rejectReason?.trim())
        return invalid({
          rejectReason: [s("Alasan reject wajib.", "A reject reason is required.")],
        });
      const nextOps = wo.operations.map((x) =>
        x.id === o.id
          ? { ...x, qtyGood: String(good), qtyReject: String(reject), status: "done" as const }
          : x,
      );
      const allDone = nextOps.every((x) => x.status === "done");
      const next = {
        ...wo,
        operations: nextOps,
        status: allDone ? ("done" as const) : wo.status,
        qtyGood: allDone ? String(Math.min(...nextOps.map((x) => Number(x.qtyGood)))) : wo.qtyGood,
      };
      saveWo(next);
      // Semua operasi selesai → Production buat Bon Simpan (menunggu PPIC, 008).
      if (allDone) createBonSimpanFor(next);
      const mc = machineStates.all().find((m) => m.id === o.machineId);
      if (mc)
        machineStates.update(mc.id, {
          ...mc,
          state: "idle",
          woNumber: undefined,
          operationName: undefined,
          since: undefined,
        });
      return ok(next);
    }),

    http.get(`${url}/machines`, ({ request }) => {
      const g = requireAuth(request, "production.progress.read");
      if (g.response) return g.response;
      return ok(machineStates.all());
    }),

    http.post(`${url}/machines/:id/downtime`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "production.issue.write");
      if (g.response) return g.response;
      const mc = machineStates.find(String(params.id));
      if (!mc) return notFound(s("Mesin tidak ditemukan.", "Machine not found."));
      const body = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!body.reason?.trim())
        return invalid({
          reason: [s("Jenis kendala wajib diisi.", "A downtime reason is required.")],
        });
      const next = {
        ...mc,
        state: "down" as const,
        downtimeReason: body.reason,
        since: new Date().toISOString(),
        woNumber: undefined,
        operationName: undefined,
      };
      machineStates.update(mc.id, next);
      return ok(next);
    }),

    http.post(`${url}/machines/:id/resume`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "production.issue.write");
      if (g.response) return g.response;
      const mc = machineStates.find(String(params.id));
      if (!mc) return notFound(s("Mesin tidak ditemukan.", "Machine not found."));
      const next = { ...mc, state: "idle" as const, downtimeReason: undefined, since: undefined };
      machineStates.update(mc.id, next);
      return ok(next);
    }),
  ];
}
