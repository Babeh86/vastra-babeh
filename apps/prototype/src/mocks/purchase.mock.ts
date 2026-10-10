/**
 * Backend palsu /purchase/* — request, perbandingan penawaran (vendor cukup PDF), PO, goods receipt.
 * Kontrak di features/purchase/purchase.api.ts. Data dari koleksi ERP (request ← PPIC/cabang;
 * PO ← request; goods receipt ← PO). Proses di pusat; terima di gudang tujuan.
 */
import { http, notFound, ok, readListQuery, requireAuth, say } from "@ozwals/mock-server";
import { pageOf } from "./inventory/inventory.mock";
import { registerInUse } from "./master/crud";
import { goodsReceipts, purchaseOrders, purchaseRequests } from "./erp/state";

export function purchaseHandlers(base: string) {
  const url = `${base}/purchase`;
  // Vendor yang punya penawaran/PO tidak boleh dihapus dari master (PRD §4.1).
  registerInUse((masterUrl, id, s) =>
    masterUrl === `${base}/master/suppliers` && purchaseRequests.all().some((r) => r.quotes.some((q) => q.vendorId === id))
      ? { code: "supplier_in_use", message: s("Vendor ini sudah dipakai di permintaan pembelian. Nonaktifkan saja.", "This vendor is used in a purchase request. Deactivate it instead.") }
      : null,
  );
  return [
    http.get(`${url}/summary`, ({ request }) => {
      const g = requireAuth(request, "purchase.request.read");
      if (g.response) return g.response;
      const reqs = purchaseRequests.all();
      const pos = purchaseOrders.all();
      return ok({
        openRequests: reqs.filter((r) => r.status !== "done").length,
        pendingApproval: pos.filter((o) => o.status === "waiting_approval").length,
        openPo: pos.filter((o) => o.status !== "closed").length,
        overdue: pos.filter(
          (o) => o.status !== "closed" && o.expectedDate < new Date().toISOString().slice(0, 10),
        ).length,
      });
    }),

    http.get(`${url}/requests`, ({ request }) => {
      const g = requireAuth(request, "purchase.request.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = purchaseRequests
        .all()
        .filter((r) => !q.filter?.status || r.status === q.filter.status)
        .filter((r) => !q.filter?.origin || r.origin === q.filter.origin)
        .filter(
          (r) =>
            !q.search ||
            r.number.toLowerCase().includes(q.search) ||
            r.originLabel.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "number:asc" },
        { number: (r) => r.number, neededBy: (r) => r.neededBy },
      );
      return ok(page, { pagination });
    }),

    http.get(`${url}/requests/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.read");
      if (g.response) return g.response;
      const r = purchaseRequests.find(String(params.id));
      return r ? ok(r) : notFound(s("Request tidak ditemukan.", "Request not found."));
    }),

    http.get(`${url}/orders`, ({ request }) => {
      const g = requireAuth(request, "purchase.order.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = purchaseOrders
        .all()
        .filter((o) => !q.filter?.status || o.status === q.filter.status)
        .filter(
          (o) =>
            !q.search ||
            o.number.toLowerCase().includes(q.search) ||
            o.vendorName.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "number:desc" },
        { number: (o) => o.number, orderDate: (o) => o.orderDate },
      );
      return ok(page, { pagination });
    }),

    http.post(`${url}/orders/:id/approve`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.order.approve");
      if (g.response) return g.response;
      const o = purchaseOrders.find(String(params.id));
      if (!o) return notFound(s("PO tidak ditemukan.", "Purchase order not found."));
      const next = { ...o, status: "approved" as const };
      purchaseOrders.update(o.id, next);
      return ok(next);
    }),

    http.get(`${url}/receipts`, ({ request }) => {
      const g = requireAuth(request, "purchase.receipt.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = goodsReceipts
        .all()
        .filter(
          (r) =>
            !q.search ||
            r.number.toLowerCase().includes(q.search) ||
            r.poNumber.toLowerCase().includes(q.search) ||
            r.vendorName.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "number:desc" },
        { number: (r) => r.number, receivedAt: (r) => r.receivedAt },
      );
      return ok(page, { pagination });
    }),
  ];
}
