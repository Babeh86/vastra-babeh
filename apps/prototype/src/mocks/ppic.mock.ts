/**
 * Backend palsu /ppic/* — Order Request, BOM/routing, MRP, Work Order, jadwal & beban mesin.
 * Kontrak di features/ppic/ppic.api.ts. Data dari koleksi ERP (mocks/erp/state) yang terhubung
 * ke master & SO Engineering nyata. Peran PPIC (Jakarta).
 */
import { conflict, http, notFound, ok, readListQuery, requireAuth, say } from "@ozwals/mock-server";
import { pageOf } from "./inventory/inventory.mock";
import { orderRequests, machineLoad, ppicWorkOrders } from "./erp/state";
import { releaseWorkOrdersFor, startProductionFor, createBonPengambilanFor } from "./erp/link";

export function ppicHandlers(base: string) {
  const url = `${base}/ppic`;
  return [
    http.get(`${url}/summary`, ({ request }) => {
      const g = requireAuth(request, "ppic.order.read");
      if (g.response) return g.response;
      const requests = orderRequests.all();
      const wos = ppicWorkOrders.all();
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
      });
    }),

    http.get(`${url}/order-requests`, ({ request }) => {
      const g = requireAuth(request, "ppic.order.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = orderRequests
        .all()
        .filter((r) => !q.filter?.status || r.status === q.filter.status)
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

    http.post(`${url}/order-requests/:id/plan`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.bom.write");
      if (g.response) return g.response;
      const r = orderRequests.find(String(params.id));
      if (!r) return notFound(s("Order Request tidak ditemukan.", "Order request not found."));
      const next = {
        ...r,
        fromLibrary: true,
        status: "ready" as const,
      };
      orderRequests.update(r.id, next);
      // Menyiapkan rencana → rilis Work Order per sub-assy (008/PPIC).
      releaseWorkOrdersFor(next);
      return ok(next);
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

    http.post(`${url}/work-orders/:id/release`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.workorder.write");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      if (!w) return notFound(s("Work Order tidak ditemukan.", "Work order not found."));
      const next = { ...w, status: "released" as const };
      ppicWorkOrders.update(w.id, next);
      // Dirilis → muncul di lantai pabrik (Production, 008).
      startProductionFor(next);
      return ok(next);
    }),

    /** PPIC membuat bon pengambilan bahan untuk sebuah WO (007). */
    http.post(`${url}/work-orders/:id/request-materials`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "ppic.control.write");
      if (g.response) return g.response;
      const w = ppicWorkOrders.find(String(params.id));
      if (!w) return notFound(s("Work Order tidak ditemukan.", "Work order not found."));
      const created = createBonPengambilanFor(w, "PPIC");
      if (!created) return conflict("already_requested", s("Bon pengambilan untuk WO ini sudah ada.", "A picking slip for this WO already exists."));
      return ok(created);
    }),

    http.get(`${url}/schedule`, ({ request }) => {
      const g = requireAuth(request, "ppic.schedule.read");
      if (g.response) return g.response;
      return ok({ machines: machineLoad.all() });
    }),
  ];
}
