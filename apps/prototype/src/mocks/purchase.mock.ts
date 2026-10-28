/**
 * Backend palsu /purchase/* — request, perbandingan penawaran (vendor cukup PDF), PO, goods receipt.
 * Kontrak di features/purchase/purchase.api.ts. Data dari koleksi ERP (request ← PPIC/cabang;
 * PO ← request; goods receipt ← PO). Proses di pusat; terima di gudang tujuan.
 */
import { conflict, created, http, invalid, notFound, ok, readListQuery, requireAuth, say } from "@ozwals/mock-server";
import { branchOf, pageOf } from "./inventory/inventory.mock";
import { registerInUse } from "./master/crud";
import { goodsReceipts, payables, purchaseOrders, purchaseRequests } from "./erp/state";
import { issueNumber } from "./settings.mock";
import { parts } from "./master/parts.mock";
import { users } from "./master/users.mock";
import { post } from "./inventory/state";
import { conditionOf, type GoodsReceipt, type ReplacementAction } from "@/features/purchase/purchase.api";

/** Qty baik yang sudah disetujui untuk satu part di PO (GR pending belum dihitung). */
function receivedGoodSoFar(poId: string, partCode: string | undefined): number {
  return goodsReceipts
    .all()
    .filter((g) => g.poId === poId && g.status === "approved")
    .reduce((n, g) => n + Number(g.lines.find((l) => l.partCode === partCode)?.received ?? 0), 0);
}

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
      // Warehouse (pencatat GR) hanya melihat PO yang dikirim ke gudangnya (012).
      // Purchasing/Superadmin (punya purchase.receipt.approve atau "*") melihat semua PO.
      const isWarehouse = g.user.permissions.includes("warehouse.receipt.write") && !g.user.permissions.includes("purchase.receipt.approve");
      const own = isWarehouse ? branchOf(g.user) : null;
      const rows = purchaseOrders
        .all()
        .filter((o) => !q.filter?.status || o.status === q.filter.status)
        .filter((o) => own === null || o.destinationBranchId === own)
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

    http.get(`${url}/orders/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.order.read");
      if (g.response) return g.response;
      const o = purchaseOrders.find(String(params.id));
      if (!o) return notFound(s("PO tidak ditemukan.", "Purchase order not found."));
      return ok(o);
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
     * Catat GR (012, Warehouse gudang tujuan). Hanya mencatat — stok & PO belum berubah
     * sampai Purchasing menyetujui. Qty baik + reject tidak boleh melebihi sisa qty PO.
     */
    http.post(`${url}/receipts`, async ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.receipt.write");
      if (g.response) return g.response;
      const body = (await request.json()) as {
        poId?: string;
        receivedAt?: string;
        sender?: string;
        documents?: { name?: string; size?: number; type?: string }[];
        lines?: { partCode?: string; qtyGood?: string; qtyReject?: string; rejectReason?: string }[];
      };
      const po = purchaseOrders.find(body.poId ?? "");
      if (!po) return notFound(s("PO tidak ditemukan.", "Purchase order not found."));
      const own = branchOf(g.user);
      if (own !== null && po.destinationBranchId && own !== po.destinationBranchId) {
        return conflict("forbidden_branch", s("Hanya gudang tujuan PO yang bisa mencatat penerimaan ini.", "Only the PO's destination warehouse can record this receipt."));
      }
      if (po.status !== "sent" && po.status !== "partial") {
        return conflict("invalid_status", s("Penerimaan hanya untuk PO yang sudah dikirim ke vendor.", "Receiving is only for POs sent to the vendor."));
      }
      const lines = body.lines ?? [];
      if (!lines.length) return invalid({ lines: [s("Minimal satu baris penerimaan.", "At least one receipt line.")] });

      const grLines: GoodsReceipt["lines"] = [];
      for (const [i, l] of lines.entries()) {
        const poLine = po.lines.find((x) => x.partCode === l.partCode) ?? po.lines[i];
        if (!poLine) return invalid({ [`lines.${i}.partCode`]: [s("Part tidak dikenal di PO ini.", "Unknown part on this PO.")] });
        const good = l.qtyGood ?? "0";
        const reject = l.qtyReject ?? "0";
        const remaining = Number(poLine.qty) - receivedGoodSoFar(po.id, poLine.partCode);
        if (Number(good) + Number(reject) > remaining) return invalid({ [`lines.${i}.qtyGood`]: [s("Qty baik + reject melebihi sisa qty PO.", "Good + reject exceeds the remaining PO quantity.")] });
        if (Number(reject) > 0 && !l.rejectReason?.trim()) return invalid({ [`lines.${i}.rejectReason`]: [s("Alasan reject wajib.", "A reject reason is required.")] });
        grLines.push({ id: `grl-${Date.now()}-${i}`, partCode: poLine.partCode, partName: poLine.partName, ordered: poLine.qty, received: good, reject, rejectReason: l.rejectReason?.trim() || undefined });
      }
      const me = users.find(g.user.id);
      const gr = goodsReceipts.insert({
        number: issueNumber("goodsReceipt", "", new Date(body.receivedAt ?? Date.now())) ?? "GR",
        poId: po.id,
        poNumber: po.number,
        vendorName: po.vendorName,
        destinationBranchId: po.destinationBranchId,
        receivedAt: (body.receivedAt ? new Date(body.receivedAt) : new Date()).toISOString().slice(0, 10),
        status: "pending",
        // Hasil penerimaan ditentukan Gudang lewat qty yang dicatat, bukan dipilih bebas,
        // supaya label status tidak pernah bertentangan dengan angka.
        condition: conditionOf(grLines),
        sender: body.sender?.trim() || undefined,
        documents: (body.documents ?? [])
          .filter((d) => d.name)
          .map((d) => ({ name: d.name!, size: Number(d.size ?? 0), type: d.type ?? "application/octet-stream" })),
        recordedBy: me?.name ?? g.user.name,
        lines: grLines,
      });
      return created(gr);
    }),

    /**
     * Setujui GR (012, purchase.receipt.approve). Semua-atau-tidak-sama-sekali: validasi dulu,
     * lalu tulis stok (post), status PO, dan draft AP (accounting) bersama.
     */
    http.post(`${url}/receipts/:id/approve`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.receipt.approve");
      if (g.response) return g.response;
      const gr = goodsReceipts.find(String(params.id));
      if (!gr) return notFound(s("GR tidak ditemukan.", "Goods receipt not found."));
      if (gr.status !== "pending") return conflict("invalid_status", s("GR ini sudah diputuskan.", "This receipt has already been decided."));
      const po = purchaseOrders.find(gr.poId);
      if (!po) return notFound(s("PO tidak ditemukan.", "Purchase order not found."));
      const branchId = gr.destinationBranchId ?? po.destinationBranchId ?? "";
      const me = users.find(g.user.id);
      const actor = { id: g.user.id, name: me?.name ?? g.user.name };

      // 1) Validasi & susun baris mutasi tanpa menulis apa pun.
      const goodLines: { partId: string; qty: string; unitCost: string }[] = [];
      const rejectLines: { partId: string; qty: string }[] = [];
      for (const l of gr.lines) {
        const part = parts.all().find((p) => p.code === l.partCode);
        const poLine = po.lines.find((x) => x.partCode === l.partCode);
        if (!part || !poLine) return conflict("invalid_line", s("Baris GR tidak cocok dengan PO.", "Receipt line does not match the PO."));
        if (Number(l.received) > 0) goodLines.push({ partId: part.id, qty: l.received, unitCost: poLine.unitPrice });
        if (Number(l.reject) > 0) rejectLines.push({ partId: part.id, qty: l.reject });
      }

      // 2) Tulis mutasi. Reject masuk gudang reject tanpa nilai (MANUAL_IN, store reject).
      const date = new Date(gr.receivedAt).toISOString();
      if (goodLines.length) {
        const r = post({ type: "PURCHASE_IN", branchId, store: "stock", date, number: gr.number, refType: "goodsReceipt", refNumber: po.number, counterparty: { kind: "supplier", name: po.vendorName }, lines: goodLines }, actor, s);
        if (!Array.isArray(r)) return conflict(r.code, r.message);
      }
      if (rejectLines.length) {
        const r = post({ type: "MANUAL_IN", branchId, store: "reject", date, number: gr.number, refType: "goodsReceipt", refNumber: po.number, counterparty: { kind: "supplier", name: po.vendorName }, note: "Reject pembelian", lines: rejectLines }, actor, s);
        if (!Array.isArray(r)) return conflict(r.code, r.message);
      }

      // 3) Status GR, PO, dan draft AP.
      const approved = { ...gr, status: "approved" as const, decidedBy: actor.name };
      goodsReceipts.update(gr.id, approved);
      const receivedAfter = (partCode: string | undefined) =>
        goodsReceipts.all().filter((x) => x.poId === po.id && x.status === "approved").reduce((n, x) => n + Number(x.lines.find((l) => l.partCode === partCode)?.received ?? 0), 0);
      const complete = po.lines.every((l) => receivedAfter(l.partCode) >= Number(l.qty));
      purchaseOrders.update(po.id, { ...po, status: complete ? "received" : "partial" });
      const goodTotal = gr.lines.reduce((n, l) => n + Number(l.received) * Number(po.lines.find((x) => x.partCode === l.partCode)?.unitPrice ?? 0), 0);
      payables.insert({
        number: issueNumber("vendorBill", "", new Date(gr.receivedAt)) ?? `AP-${gr.number}`,
        vendorName: po.vendorName,
        poNumber: po.number,
        grNumber: gr.number,
        branchId,
        paymentTermDays: po.paymentTermDays,
        dueDate: undefined,
        total: String(Math.round(goodTotal)),
        paid: "0",
        outstanding: String(Math.round(goodTotal)),
        status: "awaiting_invoice",
      });
      return ok(approved);
    }),

    /**
     * Minta ganti (012): GR ditandai "Minta Ganti", stok tidak berubah, PO tetap terbuka.
     * Penggantian datang sebagai GR baru.
     */
    http.post(`${url}/receipts/:id/request-replacement`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.receipt.approve");
      if (g.response) return g.response;
      const gr = goodsReceipts.find(String(params.id));
      if (!gr) return notFound(s("GR tidak ditemukan.", "Goods receipt not found."));
      if (gr.status !== "pending") return conflict("invalid_status", s("GR ini sudah diputuskan.", "This receipt has already been decided."));
      const body = (await request.json()) as { actions?: ReplacementAction[]; dueDate?: string; reason?: string };
      const errors: Record<string, string[]> = {};
      if (!body.actions?.length) errors.actions = [s("Pilih minimal satu tindakan.", "Choose at least one action.")];
      if (!body.dueDate) errors.dueDate = [s("Tanggal jatuh tempo wajib.", "Due date is required.")];
      if (!body.reason?.trim()) errors.reason = [s("Alasan wajib.", "Reason is required.")];
      if (Object.keys(errors).length) return invalid(errors);
      const decidedBy = users.find(g.user.id)?.name ?? g.user.name;
      const next = { ...gr, status: "replacement" as const, decidedBy, replacement: { actions: body.actions!, dueDate: body.dueDate!, reason: body.reason!.trim() } };
      goodsReceipts.update(gr.id, next);
      return ok(next);
    }),

    http.get(`${url}/receipts/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.receipt.read");
      if (g.response) return g.response;
      const gr = goodsReceipts.find(String(params.id));
      if (!gr) return notFound(s("GR tidak ditemukan.", "Goods receipt not found."));
      if (gr.destinationBranchId && branchOf(g.user) !== null && gr.destinationBranchId !== branchOf(g.user)) {
        return conflict("forbidden_branch", s("GR ini milik gudang cabang lain.", "This receipt belongs to another branch's warehouse."));
      }
      return ok(gr);
    }),

    http.get(`${url}/receipts`, ({ request }) => {
      const g = requireAuth(request, "purchase.receipt.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = goodsReceipts
        .all()
        .filter((r) => !q.filter?.status || r.status === q.filter.status)
        .filter((r) => !q.filter?.branchId || r.destinationBranchId === q.filter.branchId)
        // Warehouse hanya melihat GR cabangnya (012); Purchasing/Superadmin semua.
        .filter((r) => {
          const isWh = g.user.permissions.includes("warehouse.receipt.write") && !g.user.permissions.includes("purchase.receipt.approve");
          return !isWh || r.destinationBranchId === branchOf(g.user);
        })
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
