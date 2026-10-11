/**
 * Backend palsu /purchase/* — request, perbandingan penawaran (vendor cukup PDF), PO, goods receipt.
 * Kontrak di features/purchase/purchase.api.ts. Data dari koleksi ERP (request ← PPIC/cabang;
 * PO ← request; goods receipt ← PO). Proses di pusat; terima di gudang tujuan.
 */
import { conflict, created, http, invalid, notFound, ok, readListQuery, requireAuth, say } from "@ozwals/mock-server";
import { pageOf } from "./inventory/inventory.mock";
import { registerInUse } from "./master/crud";
import { branchOf } from "./inventory/inventory.mock";
import { goodsReceipts, purchaseOrders, purchaseRequests } from "./erp/state";
import { issueNumber } from "./settings.mock";
import { parts } from "./master/parts.mock";
import { users } from "./master/users.mock";
import { post } from "./inventory/state";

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

    /**
     * Goods Receipt: Warehouse gudang tujuan mencatat penerimaan per PO (003 revisi).
     * Hanya qty baik yang masuk stok (harga PO); reject masuk gudang reject tanpa nilai.
     */
    http.post(`${url}/receipts`, async ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.receipt.write");
      if (g.response) return g.response;
      const body = (await request.json()) as { poId?: string; receivedAt?: string; lines?: { partCode?: string; qtyGood?: string; qtyReject?: string; rejectReason?: string }[] };
      const po = purchaseOrders.find(body.poId ?? "");
      if (!po) return notFound(s("PO tidak ditemukan.", "Purchase order not found."));
      // Hanya Warehouse gudang tujuan (atau Superadmin) yang boleh menerima PO ini.
      const own = branchOf(g.user);
      if (own !== null && po.destinationBranchId && own !== po.destinationBranchId) {
        return conflict("forbidden_branch", s("Hanya gudang tujuan PO yang bisa mencatat penerimaan ini.", "Only the PO's destination warehouse can record this receipt."));
      }
      if (po.status !== "sent" && po.status !== "partial" && po.status !== "approved") {
        return conflict("invalid_status", s("Penerimaan hanya untuk PO yang sudah dikirim ke vendor.", "Receiving is only for POs sent to the vendor."));
      }
      const lines = body.lines ?? [];
      if (!lines.length) return invalid({ lines: [s("Minimal satu baris penerimaan.", "At least one receipt line.")] });
      const branchId = po.destinationBranchId ?? own ?? "";
      const me = users.find(g.user.id);
      const actor = { id: g.user.id, name: me?.name ?? g.user.name };
      const grNumber = issueNumber("goodsReceipt", "", new Date(body.receivedAt ?? Date.now())) ?? "GR";
      const goodLines: { partId: string; qty: string; unitCost: string }[] = [];
      const rejectLines: { partId: string; qty: string }[] = [];
      const grLines: { id: string; partCode?: string; partName: string; ordered: string; received: string; reject: string }[] = [];
      for (const [i, l] of lines.entries()) {
        const poLine = po.lines.find((x) => x.partCode === l.partCode) ?? po.lines[i];
        const part = parts.all().find((p) => p.code === (l.partCode ?? poLine?.partCode));
        if (!part || !poLine) return invalid({ [`lines.${i}.partCode`]: [s("Part tidak dikenal di PO ini.", "Unknown part on this PO.")] });
        const good = l.qtyGood ?? "0";
        const reject = l.qtyReject ?? "0";
        if (Number(good) + Number(reject) > Number(poLine.qty)) return invalid({ [`lines.${i}.qtyGood`]: [s("Qty baik + reject melebihi qty PO.", "Good + reject exceeds the PO quantity.")] });
        if (Number(reject) > 0 && !l.rejectReason?.trim()) return invalid({ [`lines.${i}.rejectReason`]: [s("Alasan reject wajib.", "A reject reason is required.")] });
        if (Number(good) > 0) goodLines.push({ partId: part.id, qty: good, unitCost: poLine.unitPrice });
        if (Number(reject) > 0) rejectLines.push({ partId: part.id, qty: reject });
        grLines.push({ id: `grl-${Date.now()}-${i}`, partCode: part.code, partName: part.name, ordered: poLine.qty, received: good, reject });
      }
      const receivedAt = body.receivedAt ? new Date(body.receivedAt).toISOString() : new Date().toISOString();
      if (goodLines.length) {
        const r = post({ type: "PURCHASE_IN", branchId, store: "stock", date: receivedAt, number: grNumber, refType: "goodsReceipt", refNumber: po.number, counterparty: { kind: "supplier", name: po.vendorName }, lines: goodLines }, actor, s);
        if (!Array.isArray(r)) return conflict(r.code, r.message);
      }
      if (rejectLines.length) {
        const r = post({ type: "MANUAL_IN", branchId, store: "reject", date: receivedAt, number: grNumber, refType: "goodsReceipt", refNumber: po.number, counterparty: { kind: "supplier", name: po.vendorName }, note: "Reject pembelian", lines: rejectLines }, actor, s);
        if (!Array.isArray(r)) return conflict(r.code, r.message);
      }
      const allReceived = grLines.every((l) => Number(l.received) >= Number(l.ordered));
      purchaseOrders.update(po.id, { ...po, status: allReceived ? "received" : "partial" });
      const gr = goodsReceipts.insert({ number: grNumber, poNumber: po.number, vendorName: po.vendorName, destinationBranchId: branchId, receivedAt: receivedAt.slice(0, 10), status: allReceived ? "all" : "partial", lines: grLines });
      return created(gr);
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
