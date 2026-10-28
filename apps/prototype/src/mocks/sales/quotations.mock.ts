/**
 * Backend palsu /sales/quotations dan /sales/price-requests — mengikuti kontrak di
 * features/sales/sales.api.ts. Aturan: harga part/jasa dari master, batas diskon per peran
 * (Sales → approval Sales Manager; Manager tidak boleh melewati batasnya), Sales hanya melihat
 * miliknya, revisi saat mengubah dokumen yang sudah final, Won wajib PO, Lost wajib alasan.
 */
import { conflict, created, fail, http, invalid, noContent, notFound, ok, readListQuery, requireAuth, say, type DemoUser, type Say } from "@ozwals/mock-server";
import { compareDecimal, sumDecimals } from "@ozwals/utils";
import { customers } from "../master/partners.mock";
import { branches } from "../master/branches.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { pageOf } from "../inventory/inventory.mock";
import {
  addDays, availabilityOf, branchOfUser, canApprove, canSee, isSuperadmin, maxDiscountFor, normalizeLines, withTotals,
  type Activity, type LineInput, type QuotationKind, type QuotationRow, type Terms,
} from "./core";
import { priceRequests, quotations } from "./state";
import { createOrderForQuotation } from "./orders.mock";
import { orders } from "./state";

type Body = {
  kind: QuotationKind;
  customerId: string;
  salesId?: string;
  date?: string;
  lines: LineInput[];
  discountPct: string;
  ppn: boolean;
  terms: Terms;
  notes?: string;
  priceRequestId?: string;
};

const nameOf = (u: DemoUser) => users.find(u.id)?.name ?? u.name;
const act = (u: DemoUser, action: string, note?: string): Activity => ({ at: new Date().toISOString(), userId: u.id, userName: nameOf(u), action, note });
const isExpired = (q: QuotationRow) => (q.status === "created" || q.status === "negotiation") && q.validUntil < new Date().toISOString().slice(0, 10);

/** Baris part diberi ketersediaan per cabang saat dibaca (stok saat ini). */
function present(q: QuotationRow) {
  const pr = q.priceRequestId ? priceRequests.find(q.priceRequestId) : undefined;
  return {
    ...q,
    displayNumber: q.revision ? `${q.number}-R${q.revision}` : q.number,
    expired: isExpired(q),
    order: (() => {
      const so = orders.all().find((o) => o.quotationId === q.id && o.status !== "cancelled");
      return so ? { id: so.id, number: so.number } : undefined;
    })(),
    priceRequestNumber: pr?.number,
    estimate: pr?.estimate,
    lines: q.lines.map((l) => (l.type === "part" && l.refId ? { ...l, availability: availabilityOf(l.refId) } : l)),
  };
}

function validateBody(s: Say, user: DemoUser, body: Body) {
  const errors: Record<string, string[]> = {};
  const cust = customers.find(body.customerId ?? "");
  if (!cust || cust.status !== "aktif") errors.customerId = [s("Customer wajib dipilih (aktif).", "An active customer is required.")];
  if (!/^\d+(\.\d+)?$/.test(body.discountPct ?? "") || compareDecimal(body.discountPct, "100") === 1) errors.discountPct = [s("Diskon 0–100%.", "Discount must be 0–100%.")];
  else {
    const { hard } = maxDiscountFor(user);
    if (hard !== null && compareDecimal(body.discountPct, hard) === 1) errors.discountPct = [s(`Diskon maksimal ${hard}%.`, `Maximum discount is ${hard}%.`)];
  }
  if (!body.terms || !(body.terms.validityDays > 0)) errors["terms.validityDays"] = [s("Masa berlaku wajib diisi.", "Validity is required.")];
  if (!body.terms || body.terms.paymentDays < 0) errors["terms.paymentDays"] = [s("Termin tidak valid.", "Invalid payment term.")];
  const norm = normalizeLines(body.lines, s);
  Object.assign(errors, norm.errors);
  return { errors, lines: norm.lines };
}

export function quotationHandlers(base: string) {
  const url = `${base}/sales/quotations`;

  const load = (s: Say, user: DemoUser, id: string): QuotationRow | Response => {
    const q = quotations.find(id);
    if (!q || !canSee(user, q)) return notFound(s("Quotation tidak ditemukan.", "Quotation not found."));
    return q;
  };
  const visible = (user: DemoUser) => quotations.where((q) => canSee(user, q));

  return [
    http.get(`${url}/summary`, ({ request }) => {
      const guard = requireAuth(request, "sales.quotation.read");
      if (guard.response) return guard.response;
      const rows = visible(guard.user);
      const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
      const closed = rows.filter((q) => (q.status === "won" || q.status === "lost") && q.updatedAt >= since);
      const won = closed.filter((q) => q.status === "won").length;
      return ok({
        openValue: sumDecimals(rows.filter((q) => q.status === "created" || q.status === "negotiation").map((q): string => q.totals.total).concat("0")),
        winRate: closed.length ? String(Math.round((won / closed.length) * 100)) : "0",
        waitingApproval: rows.filter((q) => q.status === "waiting_approval").length,
        expired: rows.filter(isExpired).length,
        awaitingSo: rows.filter((q) => q.status === "won").length,
      });
    }),

    http.get(url, ({ request }) => {
      const guard = requireAuth(request, "sales.quotation.read");
      if (guard.response) return guard.response;
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const search = q.search?.toLowerCase();
      const rows = visible(guard.user)
        .filter((r) => !f.status || r.status === f.status)
        .filter((r) => f.expired !== "1" || isExpired(r))
        .filter((r) => !f.kind || r.kind === f.kind)
        .filter((r) => !f.salesId || r.salesId === f.salesId)
        .filter((r) => !f.from || r.date >= f.from)
        .filter((r) => !f.to || r.date <= f.to)
        .filter((r) => !search || r.number.toLowerCase().includes(search) || (customers.find(r.customerId)?.name ?? "").toLowerCase().includes(search));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, {
        createdAt: (r) => r.createdAt,
        number: (r) => r.number,
        total: (r) => Number(r.totals.total),
      });
      return ok(page.map(present), { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request, "sales.quotation.read");
      if (guard.response) return guard.response;
      const q = load(say(request), guard.user, String(params.id));
      return q instanceof Response ? q : ok(present(q));
    }),

    http.post(url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as Body;
      const pr = body.priceRequestId ? priceRequests.find(body.priceRequestId) : undefined;
      const { errors, lines } = validateBody(s, guard.user, body);
      if (Object.keys(errors).length) return invalid(errors);
      const me = users.find(guard.user.id);
      const salesId = canApprove(guard.user) && body.salesId ? body.salesId : guard.user.id;
      const seller = users.find(salesId);
      const branchId = seller?.branchId ?? me?.branchId ?? "br-jkt";
      const date = body.date ?? new Date().toISOString().slice(0, 10);
      const calc = withTotals(lines, body.discountPct, body.ppn);
      const now = new Date().toISOString();
      const row = quotations.insert({
        number: issueNumber("quotation", branches.find(branchId)?.code ?? "") ?? "QT",
        revision: 0,
        kind: body.kind === "engineering" ? "engineering" : "customer",
        status: "draft",
        customerId: body.customerId,
        branchId,
        salesId,
        salesName: seller?.name ?? nameOf(guard.user),
        date,
        validUntil: addDays(date, body.terms.validityDays),
        lines: calc.lines,
        discountPct: body.discountPct,
        ppn: !!body.ppn,
        totals: calc.totals,
        terms: body.terms,
        notes: body.notes || undefined,
        priceRequestId: pr?.id,
        revisions: [],
        activity: [act(guard.user, "created")],
        createdAt: now,
        updatedAt: now,
      } as Omit<QuotationRow, "id">);
      if (pr) priceRequests.update(pr.id, { quotationId: row.id });
      return created(present(row));
    }),

    /** Ubah: Draft/menunggu approval diubah di tempat; Created/Negotiation menjadi revisi baru (Draft). */
    http.put(`${url}/:id`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status === "won" || q.status === "lost") return conflict("quotation_closed", s("Quotation yang sudah Won/Lost tidak bisa diubah.", "A Won/Lost quotation cannot be changed."));
      const body = (await request.json()) as Body;
      const { errors, lines } = validateBody(s, guard.user, { ...body, kind: q.kind });
      if (Object.keys(errors).length) return invalid(errors);
      const calc = withTotals(lines, body.discountPct, body.ppn);
      const date = body.date ?? q.date;
      const patch: Partial<QuotationRow> = {
        customerId: body.customerId,
        date,
        validUntil: addDays(date, body.terms.validityDays),
        lines: calc.lines,
        discountPct: body.discountPct,
        ppn: !!body.ppn,
        totals: calc.totals,
        terms: body.terms,
        notes: body.notes || undefined,
        status: "draft",
        approval: undefined,
        updatedAt: new Date().toISOString(),
      };
      if (q.status === "created" || q.status === "negotiation") {
        const snapshot = { revision: q.revision, savedAt: new Date().toISOString(), userName: nameOf(guard.user), lines: q.lines, discountPct: q.discountPct, ppn: q.ppn, totals: q.totals, terms: q.terms };
        patch.revisions = [...q.revisions, snapshot];
        patch.revision = q.revision + 1;
        patch.activity = [...q.activity, act(guard.user, "revised", `R${q.revision + 1}`)];
      } else {
        patch.activity = [...q.activity, act(guard.user, "updated")];
      }
      return ok(present(quotations.update(q.id, patch)!));
    }),

    http.delete(`${url}/:id`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status !== "draft" || q.revision > 0 || q.sentAt) return conflict("not_draft", s("Hanya Draft yang belum pernah dikirim yang bisa dihapus. Tutup sebagai Lost.", "Only a never-sent Draft can be deleted. Close it as Lost instead."));
      quotations.remove(q.id);
      if (q.priceRequestId) priceRequests.update(q.priceRequestId, { status: "estimated", quotationId: undefined });
      return noContent();
    }),

    /** Final: Created, atau Waiting Approval bila diskon melewati batas peran. */
    http.post(`${url}/:id/finalize`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status !== "draft") return conflict("invalid_status", s("Hanya Draft yang bisa difinalkan.", "Only a Draft can be finalised."));
      const { own } = maxDiscountFor(guard.user);
      const now = new Date().toISOString();
      const overLimit = own !== null && compareDecimal(q.discountPct, own) === 1;
      const updated = quotations.update(q.id, overLimit ? {
        status: "waiting_approval",
        approval: { requestedAt: now, requestedBy: nameOf(guard.user) },
        activity: [...q.activity, act(guard.user, "approvalRequested", `${Number(q.discountPct)}%`)],
        updatedAt: now,
      } : {
        status: "created",
        activity: [...q.activity, act(guard.user, "finalized")],
        updatedAt: now,
      })!;
      // Quotation dianggap selesai dibuat → price request pindah dari Estimated ke Quoted.
      if (q.priceRequestId) priceRequests.update(q.priceRequestId, { status: "quoted" });
      return ok(present(updated));
    }),

    http.post(`${url}/:id/approve`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.approve");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status !== "waiting_approval") return conflict("invalid_status", s("Quotation tidak sedang menunggu approval.", "The quotation is not waiting for approval."));
      const { hard } = maxDiscountFor(guard.user);
      if (hard !== null && compareDecimal(q.discountPct, hard) === 1) return fail(403, "forbidden", s(`Diskon melebihi batas Anda (${hard}%).`, `The discount exceeds your limit (${hard}%).`));
      const { note } = (await request.json().catch(() => ({}))) as { note?: string };
      return ok(present(quotations.update(q.id, {
        status: "created",
        approval: { ...q.approval!, decidedAt: new Date().toISOString(), decidedBy: nameOf(guard.user), approved: true, note },
        activity: [...q.activity, act(guard.user, "approved", note)],
        updatedAt: new Date().toISOString(),
      })!));
    }),

    http.post(`${url}/:id/reject`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.approve");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status !== "waiting_approval") return conflict("invalid_status", s("Quotation tidak sedang menunggu approval.", "The quotation is not waiting for approval."));
      const { note } = (await request.json().catch(() => ({}))) as { note?: string };
      if (!note?.trim()) return invalid({ note: [s("Alasan penolakan wajib diisi.", "A rejection reason is required.")] });
      const updated = quotations.update(q.id, {
        status: "draft",
        approval: { ...q.approval!, decidedAt: new Date().toISOString(), decidedBy: nameOf(guard.user), approved: false, note },
        activity: [...q.activity, act(guard.user, "rejected", note)],
        updatedAt: new Date().toISOString(),
      })!;
      // Kembali dikerjakan → estimasi tampil lagi di bagian Estimated.
      if (q.priceRequestId) priceRequests.update(q.priceRequestId, { status: "estimated" });
      return ok(present(updated));
    }),

    http.post(`${url}/:id/send`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status !== "created" && q.status !== "negotiation") return conflict("invalid_status", s("Quotation harus final (Created) sebelum dikirim.", "The quotation must be final (Created) before sending."));
      const now = new Date().toISOString();
      return ok(present(quotations.update(q.id, { status: "negotiation", sentAt: now, activity: [...q.activity, act(guard.user, "sent")], updatedAt: now })!));
    }),

    http.post(`${url}/:id/win`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status !== "created" && q.status !== "negotiation") return conflict("invalid_status", s("Hanya quotation Created/Negotiation yang bisa di-close.", "Only Created/Negotiation quotations can be closed."));
      const po = (await request.json().catch(() => ({}))) as { number?: string; date?: string; fileName?: string };
      const errors: Record<string, string[]> = {};
      if (!po.number?.trim()) errors.number = [s("Nomor PO customer wajib diisi.", "The customer PO number is required.")];
      if (!po.date) errors.date = [s("Tanggal PO wajib diisi.", "The PO date is required.")];
      if (!po.fileName) errors.fileName = [s("Lampirkan file PO customer.", "Attach the customer PO file.")];
      if (Object.keys(errors).length) return invalid(errors);
      quotations.update(q.id, {
        status: "won",
        po: { number: po.number!.trim(), date: po.date!, fileName: po.fileName! },
        activity: [...q.activity, act(guard.user, "won", po.number)],
        updatedAt: new Date().toISOString(),
      });
      // Won → Sales Order otomatis.
      createOrderForQuotation(q.id, guard.user);
      return ok(present(quotations.find(q.id)!));
    }),

    http.post(`${url}/:id/lose`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status === "won" || q.status === "lost") return conflict("invalid_status", s("Quotation sudah ditutup.", "The quotation is already closed."));
      const body = (await request.json().catch(() => ({}))) as { reason?: string; note?: string };
      if (!body.reason) return invalid({ reason: [s("Alasan wajib dipilih.", "A reason is required.")] });
      return ok(present(quotations.update(q.id, {
        status: "lost",
        lost: { reason: body.reason, note: body.note || undefined },
        activity: [...q.activity, act(guard.user, "lost", body.note)],
        updatedAt: new Date().toISOString(),
      })!));
    }),

    /** Superadmin membuka ulang Won/Lost ke Negotiation. */
    http.post(`${url}/:id/reopen`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      if (!isSuperadmin(guard.user)) return fail(403, "forbidden", s("Hanya Superadmin yang bisa membuka ulang quotation.", "Only the Superadmin can reopen a quotation."));
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      if (q.status !== "won" && q.status !== "lost") return conflict("invalid_status", s("Hanya Won/Lost yang bisa dibuka ulang.", "Only Won/Lost can be reopened."));
      return ok(present(quotations.update(q.id, { status: "negotiation", po: undefined, lost: undefined, activity: [...q.activity, act(guard.user, "reopened")], updatedAt: new Date().toISOString() })!));
    }),

    http.post(`${url}/:id/duplicate`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const q = load(s, guard.user, String(params.id));
      if (q instanceof Response) return q;
      const date = new Date().toISOString().slice(0, 10);
      const now = new Date().toISOString();
      // Harga part/jasa dibaca ulang dari master.
      const { lines } = normalizeLines(q.lines.map((l) => ({ type: l.type, refId: l.refId, name: l.name, uom: l.uom, qty: l.qty, unitPrice: l.unitPrice })), s);
      const calc = withTotals(lines, q.discountPct, q.ppn);
      const row = quotations.insert({
        ...q,
        id: undefined,
        number: issueNumber("quotation", branches.find(branchOfUser(guard.user.id) ?? "")?.code ?? "") ?? "QT",
        revision: 0,
        status: "draft",
        salesId: guard.user.id,
        salesName: nameOf(guard.user),
        branchId: branchOfUser(guard.user.id) ?? q.branchId,
        date,
        validUntil: addDays(date, q.terms.validityDays),
        lines: calc.lines,
        totals: calc.totals,
        priceRequestId: undefined,
        po: undefined,
        lost: undefined,
        approval: undefined,
        sentAt: undefined,
        revisions: [],
        activity: [act(guard.user, "duplicated", q.number)],
        createdAt: now,
        updatedAt: now,
      } as Omit<QuotationRow, "id">);
      return created(present(row));
    }),
  ];
}

export function priceRequestHandlers(base: string) {
  const url = `${base}/sales/price-requests`;
  const canRead = (u: DemoUser) => isSuperadmin(u) || u.permissions.includes("sales.quotation.read") || u.permissions.includes("engineering.request.read");
  const seesRequest = (u: DemoUser, r: { salesId: string }) => u.permissions.includes("engineering.request.read") || canSee(u, { branchId: branchOfUser(r.salesId) ?? "", salesId: r.salesId });

  return [
    http.get(url, ({ request }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      if (!canRead(guard.user)) return fail(403, "forbidden", say(request)("Anda tidak punya akses.", "You do not have access."));
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const search = q.search?.toLowerCase();
      const rows = priceRequests.where(
        (r) =>
          seesRequest(guard.user, r) &&
          (!f.status || r.status === f.status) &&
          (!search || r.number.toLowerCase().includes(search) || r.title.toLowerCase().includes(search) || (customers.find(r.customerId)?.name ?? "").toLowerCase().includes(search)),
      );
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (r) => r.createdAt });
      return ok(page, { pagination });
    }),

    http.post(url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as { customerId: string; title: string; qty: string; materialId?: string; files?: { name: string; size: number; type: string }[]; note?: string };
      const errors: Record<string, string[]> = {};
      if (!customers.find(body.customerId ?? "")) errors.customerId = [s("Customer wajib dipilih.", "Customer is required.")];
      if (!body.title?.trim()) errors.title = [s("Nama item wajib diisi.", "Item name is required.")];
      if (!/^\d+(\.\d+)?$/.test(body.qty ?? "") || compareDecimal(body.qty, "0") !== 1) errors.qty = [s("Qty harus lebih dari 0.", "Qty must be greater than 0.")];
      if (!body.files?.length) errors.files = [s("Lampirkan minimal satu file (gambar/AutoCAD/Excel).", "Attach at least one file (image/AutoCAD/Excel).")];
      if ((body.files?.length ?? 0) > 5) errors.files = [s("Maksimal 5 file.", "At most 5 files.")];
      if (Object.keys(errors).length) return invalid(errors);
      const row = priceRequests.insert({
        number: issueNumber("priceRequest", branches.find(branchOfUser(guard.user.id) ?? "")?.code ?? "") ?? "PRQ",
        customerId: body.customerId,
        title: body.title.trim(),
        qty: body.qty,
        materialId: body.materialId || undefined,
        files: body.files!,
        note: body.note || undefined,
        status: "requested",
        salesId: guard.user.id,
        salesName: nameOf(guard.user),
        createdAt: new Date().toISOString(),
      });
      return created(row);
    }),

    /** Proceed to Quotation: membuat quotation jalur Engineering (Draft) dari hasil estimasi. */
    http.post(`${url}/:id/quote`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.quotation.write");
      if (guard.response) return guard.response;
      const pr = priceRequests.find(String(params.id));
      if (!pr || !seesRequest(guard.user, pr)) return notFound(s("Permintaan tidak ditemukan.", "Request not found."));
      if (pr.status !== "estimated" || !pr.estimate) return conflict("not_estimated", s("Permintaan belum diestimasi Engineering.", "The request has not been estimated by Engineering yet."));
      const cust = customers.find(pr.customerId);
      const date = new Date().toISOString().slice(0, 10);
      const now = new Date().toISOString();
      // Item engineering: harga diisi Sales nanti (mulai 0); qty = qty job dari estimasi.
      const { lines } = normalizeLines([{ type: "item", name: pr.title, uom: "UNIT", qty: pr.qty, unitPrice: "0" }], s);
      lines.forEach((l) => (l.costPerUnit = pr.estimate?.hppPerUnit)); // acuan HPP/unit untuk Sales
      const calc = withTotals(lines, "0", true);
      const seller = users.find(pr.salesId);
      const terms: Terms = { paymentDays: cust?.paymentTermDays || 30, validityDays: 30, minOrder: "", deliveryTime: "" };
      const row = quotations.insert({
        number: issueNumber("quotation", branches.find(seller?.branchId ?? "")?.code ?? "") ?? "QT",
        revision: 0,
        kind: "engineering",
        status: "draft",
        customerId: pr.customerId,
        branchId: seller?.branchId ?? "br-jkt",
        salesId: pr.salesId,
        salesName: pr.salesName,
        date,
        validUntil: addDays(date, 30),
        lines: calc.lines,
        discountPct: "0",
        ppn: true,
        totals: calc.totals,
        terms,
        priceRequestId: pr.id,
        revisions: [],
        activity: [act(guard.user, "created", pr.number)],
        createdAt: now,
        updatedAt: now,
      } as Omit<QuotationRow, "id">);
      // Tetap `estimated` sampai quotation difinalkan — Sales masih mengerjakan harga.
      priceRequests.update(pr.id, { quotationId: row.id });
      return created(present(row));
    }),
  ];
}
