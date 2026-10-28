/**
 * Backend palsu /purchase/* — request, perbandingan penawaran (vendor cukup PDF), PO, goods receipt.
 * Kontrak di features/purchase/purchase.api.ts. Data dari koleksi ERP (request ← PPIC/cabang;
 * PO ← request; goods receipt ← PO). Proses di pusat; terima di gudang tujuan.
 */
import { conflict, created, http, invalid, notFound, ok, readListQuery, requireAuth, say } from "@ozwals/mock-server";
import { pageOf } from "./inventory/inventory.mock";
import { registerInUse } from "./master/crud";
import { branchOf } from "./inventory/inventory.mock";
import { goodsReceipts, payables, purchaseOrders, purchaseRequests, quoteRounds, quoteSubmissions, quoteConclusions } from "./erp/state";
import { issueNumber } from "./settings.mock";
import { parts } from "./master/parts.mock";
import { suppliers } from "./master/partners.mock";
import { users } from "./master/users.mock";
import { post } from "./inventory/state";
import { parseQuotePdf } from "./erp/quote-reader";

const money = (n: number | string) => String(Math.max(0, Math.round(Number(n) || 0)));

/** Salin data vendor dari master saat PO dibuat (agar surat tidak berubah bila master diperbarui). */
function vendorSnapshot(vendorName: string) {
  const s = suppliers.all().find((x) => x.name === vendorName);
  return {
    address: s?.address,
    city: s?.city,
    phone: s?.phone,
    email: s?.email,
    contactName: s?.contactName,
    npwp: s?.npwp,
    paymentTermDays: s?.paymentTermDays ?? 30,
  };
}

const addDaysIso = (iso: string, days: number) =>
  new Date(new Date(`${iso}T00:00:00`).getTime() + days * 86_400_000).toISOString().slice(0, 10);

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

    http.get(`${url}/orders/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.order.read");
      if (g.response) return g.response;
      const po = purchaseOrders.find(String(params.id));
      return po ? ok(po) : notFound(s("Purchase order tidak ditemukan.", "Purchase order not found."));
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

    /** Kirim PO ke vendor — penanda internal (tanpa email/portal), tercatat siapa & kapan. */
    http.post(`${url}/orders/:id/send`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.order.write");
      if (g.response) return g.response;
      const o = purchaseOrders.find(String(params.id));
      if (!o) return notFound(s("PO tidak ditemukan.", "Purchase order not found."));
      if (o.status === "sent" || o.status === "partial" || o.status === "received" || o.status === "closed")
        return conflict("already_sent", s("PO ini sudah dikirim ke vendor.", "This purchase order was already sent."));
      if (o.status === "waiting_approval")
        return conflict("need_approval", s("PO masih menunggu approval.", "The purchase order is still waiting for approval."));
      const next = {
        ...o,
        status: "sent" as const,
        sentAt: new Date().toISOString(),
        sentBy: g.user.name,
      };
      purchaseOrders.update(o.id, next);
      return ok(next);
    }),

    /**
     * Tutup PO. Bila belum semua baris diterima penuh, alasan wajib diisi (tutup sisa).
     * Saat ditutup, terbentuk **draft AP** ke vendor sebesar nilai yang diterima.
     */
    http.post(`${url}/orders/:id/close`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.order.write");
      if (g.response) return g.response;
      const o = purchaseOrders.find(String(params.id));
      if (!o) return notFound(s("PO tidak ditemukan.", "Purchase order not found."));
      if (o.status === "closed") return conflict("already_closed", s("PO sudah ditutup.", "The purchase order is already closed."));
      if (o.status === "created" || o.status === "waiting_approval")
        return conflict("invalid_status", s("PO harus disetujui dan dikirim dulu sebelum ditutup.", "The order must be approved and sent before closing."));
      const body = (await request.json().catch(() => ({}))) as { reason?: string };

      // Nilai diterima per baris dari Goods Receipt (qty baik).
      const receivedOf = (partCode: string) =>
        goodsReceipts
          .where((gr) => gr.poNumber === o.number)
          .flatMap((gr) => gr.lines)
          .filter((l) => l.partCode === partCode)
          .reduce((n, l) => n + Number(l.received || 0), 0);
      const lines = o.lines.map((l) => ({ ...l, receivedQty: receivedOf(l.partCode) }));
      const fullyReceived = lines.every((l) => l.receivedQty >= Number(l.qty));
      if (!fullyReceived && !body.reason?.trim())
        return invalid({ reason: [s("Alasan wajib diisi bila barang belum diterima penuh.", "A reason is required when goods are not fully received.")] });

      const receivedValue = money(
        lines.reduce((n, l) => n + Math.min(l.receivedQty, Number(l.qty)) * Number(l.unitPrice), 0),
      );
      const now = new Date().toISOString();
      const next = {
        ...o,
        status: "closed" as const,
        closedAt: now,
        closedBy: g.user.name,
        closeReason: body.reason?.trim() || undefined,
      };
      purchaseOrders.update(o.id, next);

      // Draft AP (hutang usaha) — sekali per PO, sebesar nilai diterima.
      if (!payables.all().some((p) => p.poNumber === o.number)) {
        if (Number(receivedValue) > 0) {
          payables.insert({
            number: issueNumber("vendorBill", "JKT") ?? "AP",
            vendorName: o.vendorName,
            poNumber: o.number,
            dueDate: o.dueDate ?? addDaysIso(now.slice(0, 10), 30),
            total: receivedValue,
            paid: "0",
            outstanding: receivedValue,
            status: "draft",
          });
        }
      }
      return ok(next);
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
    // ── Terminal penawaran vendor (009) ─────────────────────────────────────
    http.get(`${url}/quote-requests`, ({ request }) => {
      const g = requireAuth(request, "purchase.request.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const search = q.search?.toLowerCase();
      const rows = purchaseRequests.all().map((r) => {
        const rounds = quoteRounds.where((x) => x.requestId === r.id).sort((a, b) => b.round - a.round);
        const active = rounds.find((x) => x.status === "open");
        const latest = active ?? rounds[0];
        const subs = latest ? quoteSubmissions.where((s) => s.roundId === latest.id) : [];
        const po = purchaseOrders.all().find((o) => o.requestId === r.id);
        return {
          requestId: r.id,
          number: r.number,
          title: r.originLabel,
          originLabel: r.originLabel,
          destinationLabel: r.destinationLabel,
          itemCount: r.lines.length,
          quoteCount: subs.length,
          round: latest?.round ?? 0,
          roundStatus: active ? ("open" as const) : latest ? ("closed" as const) : ("none" as const),
          expiresAt: latest?.expiresAt,
          poNumber: po?.number,
          status: r.status,
        };
      });
      const filtered = rows
        .filter((r) => !q.filter?.status || r.status === q.filter.status)
        .filter((r) => !search || r.number.toLowerCase().includes(search) || r.title.toLowerCase().includes(search));
      return ok(filtered);
    }),

    http.get(`${url}/quote-requests/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.read");
      if (g.response) return g.response;
      const r = purchaseRequests.find(String(params.id));
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      return ok({
        request: r,
        rounds: quoteRounds.where((x) => x.requestId === r.id).sort((a, b) => b.round - a.round),
        submissions: quoteSubmissions.where((x) => x.requestId === r.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
        conclusion: quoteConclusions.all().find((x) => x.requestId === r.id),
        po: purchaseOrders.all().find((o) => o.requestId === r.id),
      });
    }),

    /** Buat (atau ambil) link upload untuk putaran aktif. */
    http.post(`${url}/quote-requests/:id/link`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.write");
      if (g.response) return g.response;
      const r = purchaseRequests.find(String(params.id));
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      const now = new Date();
      // Link yang sudah kedaluwarsa dianggap tertutup, supaya "Buat link" selalu memberi link baru.
      const stale = quoteRounds.where((x) => x.requestId === r.id && x.status === "open" && x.expiresAt < now.toISOString());
      stale.forEach((x) => quoteRounds.update(x.id, { status: "closed", closedAt: now.toISOString(), closedBy: g.user.name }));
      const active = quoteRounds.all().find((x) => x.requestId === r.id && x.status === "open");
      if (active) return ok(active);
      const rounds = quoteRounds.where((x) => x.requestId === r.id);
      const round = rounds.length ? Math.max(...rounds.map((x) => x.round)) + 1 : 0;
      const row = quoteRounds.insert({
        requestId: r.id,
        round,
        token: `${r.id}-${round}-${Math.random().toString(36).slice(2, 6)}`,
        status: "open",
        expiresAt: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
        createdAt: now.toISOString(),
        createdBy: g.user.name,
      });
      if (r.status === "waiting") purchaseRequests.update(r.id, { status: "on_process" });
      return created(row);
    }),

    http.post(`${url}/quote-requests/:id/link/close`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.write");
      if (g.response) return g.response;
      const r = purchaseRequests.find(String(params.id));
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      const active = quoteRounds.all().find((x) => x.requestId === r.id && x.status === "open");
      if (!active) return conflict("no_open_link", s("Tidak ada link yang sedang terbuka.", "There is no open link."));
      return ok(quoteRounds.update(active.id, { status: "closed", closedAt: new Date().toISOString(), closedBy: g.user.name }));
    }),

    http.put(`${url}/quote-requests/:id/conclusion`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.write");
      if (g.response) return g.response;
      const r = purchaseRequests.find(String(params.id));
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      const body = (await request.json().catch(() => ({}))) as { text?: string };
      const text = body.text?.trim() ?? "";
      const now = new Date().toISOString();
      const existing = quoteConclusions.all().find((x) => x.requestId === r.id);
      if (existing) return ok(quoteConclusions.update(existing.id, { text, updatedAt: now, updatedBy: g.user.name }));
      return created(quoteConclusions.insert({ requestId: r.id, text, updatedAt: now, updatedBy: g.user.name }));
    }),

    /** Minta negosiasi: tutup link aktif, buat putaran baru dengan link baru. */
    http.post(`${url}/quote-requests/:id/negotiate`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.write");
      if (g.response) return g.response;
      const r = purchaseRequests.find(String(params.id));
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      const rounds = quoteRounds.where((x) => x.requestId === r.id);
      const active = rounds.find((x) => x.status === "open");
      const latest = active ?? [...rounds].sort((a, b) => b.round - a.round)[0];
      if (!latest) return conflict("no_round", s("Buat link penawaran dulu.", "Create a quotation link first."));
      const subs = quoteSubmissions.where((x) => x.roundId === latest.id);
      if (!subs.length) return conflict("no_quotes", s("Belum ada penawaran masuk untuk dinegosiasikan.", "No quotations have been submitted yet."));
      const now = new Date();
      if (active) quoteRounds.update(active.id, { status: "closed", closedAt: now.toISOString(), closedBy: g.user.name });
      const row = quoteRounds.insert({
        requestId: r.id,
        round: latest.round + 1,
        token: `${r.id}-${latest.round + 1}-${Math.random().toString(36).slice(2, 6)}`,
        status: "open",
        expiresAt: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
        createdAt: now.toISOString(),
        createdBy: g.user.name,
      });
      purchaseRequests.update(r.id, { status: "negotiation" });
      return created(row);
    }),

    /** Pilih satu penawaran → buat PO (status created, lanjut approval). */
    http.post(`${url}/quote-requests/:id/orders`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.write");
      if (g.response) return g.response;
      const r = purchaseRequests.find(String(params.id));
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      if (purchaseOrders.all().some((o) => o.requestId === r.id)) return conflict("po_exists", s("PO untuk permintaan ini sudah dibuat.", "A purchase order for this request already exists."));
      const body = (await request.json().catch(() => ({}))) as { quoteId?: string };
      const sub = quoteSubmissions.find(body.quoteId ?? "");
      if (!sub || sub.requestId !== r.id) return invalid({ quoteId: [s("Pilih penawaran yang valid.", "Choose a valid quotation.")] });
      const today = new Date().toISOString().slice(0, 10);
      const expected = new Date(Date.now() + sub.leadTimeDays * 86_400_000).toISOString().slice(0, 10);
      const snapshot = vendorSnapshot(sub.vendorName);
      const po = purchaseOrders.insert({
        number: issueNumber("purchaseOrder", "JKT") ?? "PO",
        requestId: r.id,
        requestNumber: r.number,
        vendorName: sub.vendorName,
        vendor: snapshot,
        dueDate: addDaysIso(today, snapshot.paymentTermDays ?? 30),
        status: "created",
        orderDate: today,
        expectedDate: expected,
        destinationLabel: r.destinationLabel,
        destinationBranchId: r.destinationBranchId,
        total: sub.total,
        lines: sub.items.map((l, i) => ({
          id: `pl-q-${Date.now().toString(36)}-${i}`,
          partCode: l.partCode,
          partName: l.partName,
          uom: l.uom,
          qty: l.qty,
          unitPrice: l.unitPrice,
          total: String(Math.round(Number(l.qty) * Number(l.unitPrice))),
        })),
      });
      purchaseRequests.update(r.id, { status: "done", recommendedVendorId: sub.vendorId });
      quoteRounds.where((x) => x.requestId === r.id && x.status === "open").forEach((x) =>
        quoteRounds.update(x.id, { status: "closed", closedAt: new Date().toISOString(), closedBy: g.user.name }),
      );
      return created(po);
    }),

    // ── Publik: vendor tanpa login ──
    http.get(`${base}/public/quotes/:token`, ({ request, params }) => {
      const s = say(request);
      const round = quoteRounds.all().find((x) => x.token === String(params.token));
      if (!round) return notFound(s("Link penawaran tidak dikenal.", "Unknown quotation link."));
      const r = purchaseRequests.find(round.requestId);
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      return ok({
        round,
        request: { number: r.number, title: r.originLabel, originLabel: r.originLabel, destinationLabel: r.destinationLabel },
        items: r.lines.map((l) => ({ partCode: l.partCode, partName: l.partName, uom: l.uom, qty: l.qty })),
        expired: round.status !== "open" || round.expiresAt < new Date().toISOString(),
        submittedVendors: quoteSubmissions.where((x) => x.roundId === round.id).map((x) => x.vendorName),
      });
    }),

    /** Sistem membaca PDF yang diunggah vendor (simulasi) → rincian harga yang bisa dikoreksi. */
    http.post(`${base}/public/quotes/:token/read`, async ({ request, params }) => {
      const s = say(request);
      const round = quoteRounds.all().find((x) => x.token === String(params.token));
      if (!round) return notFound(s("Link penawaran tidak dikenal.", "Unknown quotation link."));
      if (round.status !== "open" || round.expiresAt < new Date().toISOString())
        return conflict("link_closed", s("Link penawaran sudah ditutup atau kedaluwarsa.", "This quotation link is closed or expired."));
      const r = purchaseRequests.find(round.requestId);
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      const body = (await request.json().catch(() => ({}))) as { fileName?: string; fileSize?: number; fileType?: string };
      if (!body.fileName?.trim()) return invalid({ fileName: [s("File penawaran (PDF) wajib diunggah.", "A quotation file (PDF) is required.")] });
      if (!/\.pdf$/i.test(body.fileName)) return invalid({ fileName: [s("File harus PDF.", "The file must be a PDF.")] });
      return ok(parseQuotePdf(body.fileName.trim(), r.lines));
    }),

    http.post(`${base}/public/quotes/:token/submissions`, async ({ request, params }) => {
      const s = say(request);
      const round = quoteRounds.all().find((x) => x.token === String(params.token));
      if (!round) return notFound(s("Link penawaran tidak dikenal.", "Unknown quotation link."));
      if (round.status !== "open" || round.expiresAt < new Date().toISOString())
        return conflict("link_closed", s("Link penawaran sudah ditutup atau kedaluwarsa.", "This quotation link is closed or expired."));
      const r = purchaseRequests.find(round.requestId);
      if (!r) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      const body = (await request.json().catch(() => ({}))) as {
        vendorName?: string;
        fileName?: string;
        fileSize?: number;
        fileType?: string;
        fileDataUrl?: string;
        total?: string;
        leadTimeDays?: number;
        paymentTermDays?: number;
        items?: { partCode: string; unitPrice: string }[];
        vendorCorrected?: boolean;
      };
      const errors: Record<string, string[]> = {};
      if (!body.vendorName?.trim()) errors.vendorName = [s("Nama perusahaan wajib diisi.", "Company name is required.")];
      if (!body.fileName?.trim()) errors.fileName = [s("File penawaran (PDF) wajib diunggah.", "A quotation file (PDF) is required.")];
      else if (!/\.pdf$/i.test(body.fileName)) errors.fileName = [s("File harus PDF.", "The file must be a PDF.")];
      if (Object.keys(errors).length) return invalid(errors);

      // Sumber angka: hasil baca sistem, ditimpa koreksi vendor bila ada.
      const parsed = parseQuotePdf(body.fileName!.trim(), r.lines);
      const edited = new Map((body.items ?? []).map((i) => [i.partCode, i.unitPrice]));
      const items = parsed.items.map((l) => {
        const price = edited.get(l.partCode);
        return { ...l, unitPrice: price && /^\d+(\.\d+)?$/.test(price) ? money(price) : l.unitPrice };
      });
      const total = money(items.reduce((n, l) => n + Number(l.qty) * Number(l.unitPrice), 0));

      const vendorName = body.vendorName!.trim();
      const existing = quoteSubmissions.all().find((x) => x.roundId === round.id && x.vendorName.toLowerCase() === vendorName.toLowerCase());
      const payload = {
        requestId: r.id,
        roundId: round.id,
        round: round.round,
        vendorName,
        fileName: body.fileName!.trim(),
        fileSize: body.fileSize ?? 0,
        fileType: body.fileType || "application/pdf",
        fileDataUrl: body.fileDataUrl,
        total,
        leadTimeDays: Math.round(Number.isFinite(body.leadTimeDays) ? body.leadTimeDays! : parsed.leadTimeDays),
        paymentTermDays: Math.round(Number.isFinite(body.paymentTermDays) ? body.paymentTermDays! : parsed.paymentTermDays),
        items,
        confidence: parsed.confidence,
        notes: parsed.notes,
        vendorCorrected: !!body.vendorCorrected,
        submittedAt: new Date().toISOString(),
      };
      if (existing) return ok(quoteSubmissions.update(existing.id, payload));
      return created(quoteSubmissions.insert(payload));
    }),

    /** Purchasing mengoreksi hasil baca per item (berjejak siapa & kapan). */
    http.put(`${url}/quote-submissions/:quoteId`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "purchase.request.write");
      if (g.response) return g.response;
      const sub = quoteSubmissions.find(String(params.quoteId));
      if (!sub) return notFound(s("Penawaran tidak ditemukan.", "Quotation not found."));
      const body = (await request.json().catch(() => ({}))) as {
        items?: { partCode: string; unitPrice: string }[];
        leadTimeDays?: number;
        paymentTermDays?: number;
      };
      const errors: Record<string, string[]> = {};
      const edited = new Map((body.items ?? []).map((i) => [i.partCode, i.unitPrice]));
      const items = sub.items.map((l, i) => {
        const price = edited.get(l.partCode);
        if (price === undefined) return l;
        if (!/^\d+(\.\d+)?$/.test(price)) errors[`items.${i}.unitPrice`] = [s("Harga tidak valid.", "Invalid price.")];
        return { ...l, unitPrice: money(price) };
      });
      if (Object.keys(errors).length) return invalid(errors);
      const total = money(items.reduce((n, l) => n + Number(l.qty) * Number(l.unitPrice), 0));
      return ok(
        quoteSubmissions.update(sub.id, {
          items,
          total,
          leadTimeDays: Number.isFinite(body.leadTimeDays) ? Math.round(body.leadTimeDays!) : sub.leadTimeDays,
          paymentTermDays: Number.isFinite(body.paymentTermDays) ? Math.round(body.paymentTermDays!) : sub.paymentTermDays,
          corrected: true,
          correctedAt: new Date().toISOString(),
          correctedBy: g.user.name,
        }),
      );
    }),
  ];
}
