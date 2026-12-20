/**
 * Backend palsu /sales/orders, /sales/deliveries, /sales/returns, /sales/customers/{id}/overview —
 * mengikuti kontrak di features/sales/sales.api.ts. Cakupan per cabang lewat `canSee`; stok lewat
 * `post()` gudang.
 */
import { conflict, created, fail, http, invalid, notFound, ok, readListQuery, requireAuth, say, type DemoUser, type Say } from "@ozwals/mock-server";
import { compareDecimal, sumDecimals } from "@ozwals/utils";
import { branches } from "../master/branches.mock";
import { customers } from "../master/partners.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { pageOf, postError } from "../inventory/inventory.mock";
import { post, qtyOf } from "../inventory/state";
import { branchOfUser, canSee, isSuperadmin, withTotals, type Activity } from "./core";
import { displayStatus, isPhysical, lineProgress, orderFromQuotation, returnedOnDelivery, type DeliveryRow, type OrderDisplayStatus, type SalesOrderRow, type SalesReturnRow } from "./orders";
import { deliveries, orders, quotations, salesReturns } from "./state";
import { createOrderRequestForOrder, createInvoiceForDelivery, activateInvoiceForDelivery } from "../erp/link";

const nameOf = (u: DemoUser) => users.find(u.id)?.name ?? u.name;
const act = (u: DemoUser, action: string, note?: string): Activity => ({ at: new Date().toISOString(), userId: u.id, userName: nameOf(u), action, note });
const isQty = (v: unknown) => typeof v === "string" && /^\d+(\.\d+)?$/.test(v) && compareDecimal(v, "0") === 1;
const forbidden = (s: Say, id: string, en: string) => fail(403, "forbidden", s(id, en));
/** Gudang hanya beraksi untuk cabangnya; Superadmin semua. */
const isWarehouseOf = (u: DemoUser, branchId: string) => isSuperadmin(u) || (u.permissions.includes("warehouse.movement.write") && branchOfUser(u.id) === branchId);

export function presentOrder(so: SalesOrderRow) {
  const lines = lineProgress(so, deliveries.all(), salesReturns.all());
  return {
    ...so,
    lines,
    displayStatus: displayStatus(so, lines),
    deliveries: deliveries.where((d) => d.soId === so.id).map((d) => ({ id: d.id, number: d.number, status: d.status, createdAt: d.createdAt })),
    returns: salesReturns.where((r) => r.soId === so.id).map((r) => ({ id: r.id, number: r.number, status: r.status, createdAt: r.createdAt })),
  };
}

/** Dipanggil saat quotation Won — satu quotation, satu SO. */
export function createOrderForQuotation(quotationId: string, user: DemoUser) {
  const q = quotations.find(quotationId);
  if (!q || orders.all().some((o) => o.quotationId === q.id && o.status !== "cancelled")) return undefined;
  return orders.insert(orderFromQuotation(q, act(user, "created", q.po?.number)));
}

export function orderHandlers(base: string) {
  const url = `${base}/sales/orders`;
  const load = (s: Say, u: DemoUser, id: string) => {
    const so = orders.find(id);
    return so && canSee(u, so) ? so : notFound(s("Sales Order tidak ditemukan.", "Sales Order not found."));
  };

  return [
    http.get(`${url}/summary`, ({ request }) => {
      const guard = requireAuth(request, "sales.order.read");
      if (guard.response) return guard.response;
      const f = readListQuery(request).filter ?? {};
      const rows = orders.where((o) => canSee(guard.user, o) && (!f.kind || o.kind === f.kind)).map(presentOrder);
      const month = new Date().toISOString().slice(0, 7);
      const statuses: OrderDisplayStatus[] = ["open", "confirmed", "in_ppic", "ready", "partially_delivered", "delivered", "cancelled"];
      return ok({
        open: rows.filter((o) => o.displayStatus === "open").length,
        toDeliver: rows.filter((o) => o.displayStatus === "ready" || o.displayStatus === "partially_delivered").length,
        partial: rows.filter((o) => o.displayStatus === "partially_delivered").length,
        monthValue: sumDecimals(rows.filter((o) => o.status !== "cancelled" && o.date.startsWith(month)).map((o): string => o.totals.total).concat("0")),
        statusCounts: Object.fromEntries(statuses.map((s) => [s, rows.filter((o) => o.displayStatus === s).length])),
      });
    }),

    http.get(url, ({ request }) => {
      const guard = requireAuth(request, "sales.order.read");
      if (guard.response) return guard.response;
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const search = q.search?.toLowerCase();
      const rows = orders
        .where((o) => canSee(guard.user, o) && (!f.kind || o.kind === f.kind) && (!f.customerId || o.customerId === f.customerId))
        .map(presentOrder)
        .filter((o) => !f.status || o.displayStatus === f.status)
        .filter((o) => !search || o.number.toLowerCase().includes(search) || o.po.number.toLowerCase().includes(search) || (customers.find(o.customerId)?.name ?? "").toLowerCase().includes(search));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (o) => o.createdAt, number: (o) => o.number });
      return ok(page, { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request, "sales.order.read");
      if (guard.response) return guard.response;
      const so = load(say(request), guard.user, String(params.id));
      return so instanceof Response ? so : ok(presentOrder(so));
    }),

    /** Kekurangan stok part di cabang SO terhadap sisa yang belum dikirim. */
    http.get(`${url}/:id/stock`, ({ request, params }) => {
      const guard = requireAuth(request, "sales.order.read");
      if (guard.response) return guard.response;
      const so = load(say(request), guard.user, String(params.id));
      if (so instanceof Response) return so;
      const lines = presentOrder(so).lines.filter((l) => l.type === "part" && compareDecimal(l.remaining, "0") === 1);
      return ok(
        lines.map((l) => {
          const available = qtyOf(l.refId!, so.branchId, "stock");
          const others = branches.all().filter((b) => b.id !== so.branchId).map((b) => ({ branchId: b.id, code: b.code, qty: qtyOf(l.refId!, b.id, "stock") }));
          return { lineId: l.id, partId: l.refId, name: l.name, uom: l.uom, needed: l.remaining, available, short: compareDecimal(available, l.remaining) === -1, others };
        }),
      );
    }),

    /** "PO & quotation sesuai?" — Tidak: SO batal, quotation dibuka untuk revisi. Ya: Confirmed / Di PPIC. */
    http.post(`${url}/:id/confirm`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.order.write");
      if (guard.response) return guard.response;
      const so = load(s, guard.user, String(params.id));
      if (so instanceof Response) return so;
      if (so.status !== "open") return conflict("invalid_status", s("Hanya SO berstatus Open yang bisa dikonfirmasi.", "Only Open orders can be confirmed."));
      const body = (await request.json().catch(() => ({}))) as { matches?: boolean; note?: string };
      if (body.matches === false) {
        const reason = body.note?.trim() || s("PO tidak sesuai dengan quotation", "PO does not match the quotation");
        if (so.quotationId) {
          const q = quotations.find(so.quotationId);
          if (q) quotations.update(q.id, { status: "negotiation", po: undefined, activity: [...q.activity, act(guard.user, "reopened", so.number)], updatedAt: new Date().toISOString() });
        }
        return ok(presentOrder(orders.update(so.id, { status: "cancelled", cancel: { reason, by: nameOf(guard.user), at: new Date().toISOString() }, activity: [...so.activity, act(guard.user, "notMatching", reason)] })!));
      }
      const next = so.kind === "engineering" ? "in_ppic" : "confirmed";
      const activity = [...so.activity, act(guard.user, "confirmed")];
      if (next === "in_ppic") activity.push(act(guard.user, "sentToPpic"));
      const updated = orders.update(so.id, { status: next, activity })!;
      // Jalur Engineering: SO dikonfirmasi → buat Order Request di PPIC (007).
      if (next === "in_ppic") createOrderRequestForOrder(updated);
      return ok(presentOrder(updated));
    }),

    /**
     * Gudang cabang menyatakan "barang siap diambil" (SD). Baru setelah ini surat jalan boleh
     * dibuat; SO tetap terbuka sampai barang benar-benar diambil.
     */
    http.post(`${url}/:id/ready`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.movement.write");
      if (guard.response) return guard.response;
      const so = load(s, guard.user, String(params.id));
      if (so instanceof Response) return so;
      if (!isWarehouseOf(guard.user, so.branchId)) return forbidden(s, "Hanya gudang cabang SO ini yang bisa menandai barang siap.", "Only this order's branch warehouse can mark it ready.");
      if (so.status !== "confirmed" && so.status !== "in_ppic") return conflict("invalid_status", s("Hanya SO yang sudah dikonfirmasi Sales yang bisa ditandai siap diambil.", "Only confirmed orders can be marked ready."));
      const at = new Date().toISOString();
      return ok(presentOrder(orders.update(so.id, { status: "ready", readyAt: at, activity: [...so.activity, act(guard.user, "ready")] })!));
    }),

    http.post(`${url}/:id/cancel`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.order.write");
      if (guard.response) return guard.response;
      const so = load(s, guard.user, String(params.id));
      if (so instanceof Response) return so;
      const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!reason?.trim()) return invalid({ reason: [s("Alasan wajib diisi.", "A reason is required.")] });
      if (so.status === "cancelled") return conflict("invalid_status", s("SO sudah dibatalkan.", "The order is already cancelled."));
      if (deliveries.all().some((d) => d.soId === so.id && d.status !== "cancelled")) return conflict("has_deliveries", s("SO yang sudah punya surat jalan tidak bisa dibatalkan.", "An order with delivery notes cannot be cancelled."));
      return ok(presentOrder(orders.update(so.id, { status: "cancelled", cancel: { reason: reason.trim(), by: nameOf(guard.user), at: new Date().toISOString() }, activity: [...so.activity, act(guard.user, "cancelled", reason)] })!));
    }),
  ];
}

export function deliveryHandlers(base: string) {
  const url = `${base}/sales/deliveries`;
  const canRead = (u: DemoUser) => isSuperadmin(u) || u.permissions.includes("sales.delivery.read");
  const load = (s: Say, u: DemoUser, id: string) => {
    const d = deliveries.find(id);
    return d && canSee(u, d) ? d : notFound(s("Surat jalan tidak ditemukan.", "Delivery note not found."));
  };
  const update = (d: DeliveryRow, patch: Partial<DeliveryRow>) => ok(deliveries.update(d.id, patch));

  return [
    http.get(url, ({ request }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      if (!canRead(guard.user)) return forbidden(say(request), "Anda tidak punya akses.", "You do not have access.");
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const search = q.search?.toLowerCase();
      const rows = deliveries.where(
        (d) =>
          canSee(guard.user, d) &&
          (!f.status || d.status === f.status) &&
          (!f.soId || d.soId === f.soId) &&
          (!search || d.number.toLowerCase().includes(search) || d.soNumber.toLowerCase().includes(search) || (customers.find(d.customerId)?.name ?? "").toLowerCase().includes(search)),
      );
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (d) => d.createdAt, number: (d) => d.number });
      return ok(page, { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const d = load(say(request), guard.user, String(params.id));
      return d instanceof Response ? d : ok(d);
    }),

    http.post(url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.delivery.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as { soId: string; lines: { lineId: string; qty: string }[]; shipTo?: string; note?: string };
      const so = orders.find(body.soId ?? "");
      if (!so || !canSee(guard.user, so)) return notFound(s("Sales Order tidak ditemukan.", "Sales Order not found."));
      const view = presentOrder(so);
      if (!["ready", "partially_delivered"].includes(view.displayStatus)) return conflict("invalid_status", s("Surat jalan hanya bisa dibuat setelah gudang menyatakan barang siap diambil.", "A delivery note can only be created after the warehouse marks the goods ready."));
      const errors: Record<string, string[]> = {};
      const lines = (body.lines ?? []).filter((l) => l.qty && Number(l.qty) > 0);
      if (!lines.length) errors.lines = [s("Pilih minimal satu baris dengan qty.", "Choose at least one line with a qty.")];
      lines.forEach((l, i) => {
        const line = view.lines.find((x) => x.id === l.lineId);
        if (!line || !isPhysical(line)) errors[`lines.${i}.lineId`] = [s("Baris tidak bisa dikirim.", "This line cannot be shipped.")];
        else if (!isQty(l.qty)) errors[`lines.${i}.qty`] = [s("Qty tidak valid.", "Invalid qty.")];
        else if (compareDecimal(l.qty, line.remaining) === 1) errors[`lines.${i}.qty`] = [s(`Melebihi sisa (${Number(line.remaining)}).`, `Exceeds the remaining qty (${Number(line.remaining)}).`)];
      });
      if (Object.keys(errors).length) return invalid(errors);
      const c = customers.find(so.customerId);
      const row = deliveries.insert({
        number: issueNumber("deliveryNote", branches.find(so.branchId)?.code ?? "") ?? "SJ",
        soId: so.id,
        soNumber: so.number,
        branchId: so.branchId,
        customerId: so.customerId,
        salesId: so.salesId,
        status: "waiting",
        lines: lines.map((l) => {
          const line = so.lines.find((x) => x.id === l.lineId)!;
          return { soLineId: line.id, type: line.type, refId: line.refId, name: line.name, uom: line.uom, qty: l.qty };
        }),
        shipTo: body.shipTo?.trim() || [c?.address, c?.city].filter(Boolean).join(", "),
        note: body.note || undefined,
        activity: [act(guard.user, "created")],
        createdAt: new Date().toISOString(),
      } as Omit<DeliveryRow, "id">);
      return created(row);
    }),

    http.post(`${url}/:id/confirm`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.delivery.write");
      if (guard.response) return guard.response;
      const d = load(s, guard.user, String(params.id));
      if (d instanceof Response) return d;
      if (d.status !== "waiting") return conflict("invalid_status", s("Surat jalan sudah dikonfirmasi.", "The delivery note is already confirmed."));
      return update(d, { status: "picking", activity: [...d.activity, act(guard.user, "confirmed")] });
    }),

    /** Warehouse cabang SJ mengambil barang → stok & nilainya berkurang, draft AR disiapkan. */
    http.post(`${url}/:id/pick`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const d = load(s, guard.user, String(params.id));
      if (d instanceof Response) return d;
      if (!isWarehouseOf(guard.user, d.branchId)) return forbidden(s, "Hanya gudang cabang surat jalan ini yang bisa mengambil barang.", "Only this delivery's branch warehouse can pick the goods.");
      if (d.status !== "waiting" && d.status !== "picking") return conflict("invalid_status", s("Surat jalan sudah diambil atau dibatalkan.", "The delivery note was already picked or cancelled."));
      // Jalur Engineering mengambil stok FG project; jalur Customer mengambil stok biasa.
      const parentSO = orders.find(d.soId);
      const store = parentSO?.kind === "engineering" ? "fg" : "stock";
      const partLines = d.lines.filter((l) => l.type === "part" && l.refId).map((l) => ({ partId: l.refId!, qty: l.qty }));
      if (partLines.length) {
        const result = post(
          { type: "SALES_OUT", branchId: d.branchId, store, number: d.number, refType: "deliveryNote", refNumber: d.number, counterparty: { kind: "customer", id: d.customerId, name: customers.find(d.customerId)?.name ?? "" }, projectNumber: parentSO?.quotationNumber, lines: partLines },
          { id: guard.user.id, name: nameOf(guard.user) },
          s,
        );
        if (!Array.isArray(result)) return postError(result);
      }
      // Accounting menerima draft AR untuk persiapan — AR resmi baru setelah customer menerima.
      createInvoiceForDelivery({
        soNumber: d.soNumber,
        customerName: customers.find(d.customerId)?.name ?? "Customer",
        branchId: d.branchId,
        branchName: branches.find(d.branchId)?.name ?? d.branchId,
        total: parentSO?.totals.total ?? "0",
        receivedAt: new Date().toISOString(),
      });
      return update(d, { status: "in_transit", activity: [...d.activity, act(guard.user, "picked")] });
    }),

    http.post(`${url}/:id/pod`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const d = load(s, guard.user, String(params.id));
      if (d instanceof Response) return d;
      if (!isSuperadmin(guard.user) && !guard.user.permissions.includes("sales.delivery.write") && !isWarehouseOf(guard.user, d.branchId)) return forbidden(s, "Anda tidak punya akses.", "You do not have access.");
      if (d.status !== "in_transit") return conflict("invalid_status", s("Bukti terima hanya untuk surat jalan Dalam pengiriman.", "Proof of delivery is only for in-transit delivery notes."));
      const body = (await request.json().catch(() => ({}))) as { receiverName?: string; receivedAt?: string; photo?: { name: string; size: number; type: string }; note?: string };
      const errors: Record<string, string[]> = {};
      if (!body.receiverName?.trim()) errors.receiverName = [s("Nama penerima wajib diisi.", "Receiver name is required.")];
      if (!body.photo?.name) errors.photo = [s("Foto bukti terima wajib dilampirkan.", "A proof-of-delivery photo is required.")];
      if (Object.keys(errors).length) return invalid(errors);
      const receivedAt = body.receivedAt || new Date().toISOString();
      const updated = deliveries.update(d.id, {
        status: "received",
        pod: { receiverName: body.receiverName!.trim(), receivedAt, photo: body.photo!, note: body.note || undefined },
        activity: [...d.activity, act(guard.user, "received", body.receiverName)],
      })!;
      // Barang diterima customer → draft AR menjadi AR resmi (Accounting).
      const parentSO = orders.find(d.soId);
      activateInvoiceForDelivery({
        soNumber: d.soNumber,
        customerName: customers.find(d.customerId)?.name ?? "Customer",
        branchId: d.branchId,
        branchName: branches.find(d.branchId)?.name ?? d.branchId,
        total: parentSO?.totals.total ?? "0",
        receivedAt,
      });
      return ok(updated);
    }),

    http.post(`${url}/:id/cancel`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.delivery.write");
      if (guard.response) return guard.response;
      const d = load(s, guard.user, String(params.id));
      if (d instanceof Response) return d;
      const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!reason?.trim()) return invalid({ reason: [s("Alasan wajib diisi.", "A reason is required.")] });
      if (d.status !== "waiting" && d.status !== "picking") return conflict("invalid_status", s("Surat jalan yang sudah dikirim tidak bisa dibatalkan.", "A shipped delivery note cannot be cancelled."));
      return update(d, { status: "cancelled", cancel: { reason: reason.trim(), by: nameOf(guard.user), at: new Date().toISOString() }, activity: [...d.activity, act(guard.user, "cancelled", reason)] });
    }),
  ];
}

export function returnHandlers(base: string) {
  const url = `${base}/sales/returns`;
  const canRead = (u: DemoUser) => isSuperadmin(u) || u.permissions.includes("sales.return.read") || u.permissions.includes("warehouse.movement.write");
  const load = (s: Say, u: DemoUser, id: string) => {
    const r = salesReturns.find(id);
    return r && canSee(u, r) ? r : notFound(s("Retur tidak ditemukan.", "Return not found."));
  };

  return [
    http.get(url, ({ request }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      if (!canRead(guard.user)) return forbidden(say(request), "Anda tidak punya akses.", "You do not have access.");
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const rows = salesReturns.where((r) => canSee(guard.user, r) && (!f.status || r.status === f.status));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (r) => r.createdAt });
      return ok(page, { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const r = load(say(request), guard.user, String(params.id));
      return r instanceof Response ? r : ok(r);
    }),

    /** Baris SJ yang masih bisa diretur (qty terkirim − sudah diretur) — untuk form retur. */
    http.get(`${base}/sales/deliveries/:id/returnable`, ({ request, params }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const d = deliveries.find(String(params.id));
      if (!d || !canSee(guard.user, d)) return notFound(say(request)("Surat jalan tidak ditemukan.", "Delivery note not found."));
      return ok(d.lines.map((l) => ({ ...l, returnable: String(Number(l.qty) - Number(returnedOnDelivery(d.id, l.soLineId, salesReturns.all()))) })));
    }),

    http.post(url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.return.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as { deliveryId: string; lines: { lineId: string; qty: string; reason: "wrong_part" | "reject" }[]; note?: string };
      const d = deliveries.find(body.deliveryId ?? "");
      if (!d || !canSee(guard.user, d)) return invalid({ deliveryId: [s("Pilih surat jalan.", "Choose a delivery note.")] });
      if (d.status !== "received" && d.status !== "returned") return conflict("invalid_status", s("Retur hanya untuk surat jalan yang sudah Diterima.", "Returns are only for received delivery notes."));
      const errors: Record<string, string[]> = {};
      const lines = (body.lines ?? []).filter((l) => l.qty && Number(l.qty) > 0);
      if (!lines.length) errors.lines = [s("Pilih minimal satu baris dengan qty.", "Choose at least one line with a qty.")];
      lines.forEach((l, i) => {
        const line = d.lines.find((x) => x.soLineId === l.lineId);
        const left = line ? String(Number(line.qty) - Number(returnedOnDelivery(d.id, line.soLineId, salesReturns.all()))) : "0";
        if (!line) errors[`lines.${i}.lineId`] = [s("Baris tidak ada di surat jalan.", "Line is not on the delivery note.")];
        else if (!isQty(l.qty) || compareDecimal(l.qty, left) === 1) errors[`lines.${i}.qty`] = [s(`Maksimal ${Number(left)}.`, `At most ${Number(left)}.`)];
        if (l.reason !== "wrong_part" && l.reason !== "reject") errors[`lines.${i}.reason`] = [s("Alasan wajib dipilih.", "A reason is required.")];
      });
      if (Object.keys(errors).length) return invalid(errors);
      const row = salesReturns.insert({
        number: issueNumber("salesReturn", branches.find(d.branchId)?.code ?? "") ?? "RTN",
        deliveryId: d.id,
        deliveryNumber: d.number,
        soId: d.soId,
        soNumber: d.soNumber,
        branchId: d.branchId,
        customerId: d.customerId,
        salesId: d.salesId,
        status: "submitted",
        lines: lines.map((l) => {
          const line = d.lines.find((x) => x.soLineId === l.lineId)!;
          return { soLineId: line.soLineId, refId: line.refId, name: line.name, uom: line.uom, qty: l.qty, reason: l.reason };
        }),
        note: body.note || undefined,
        activity: [act(guard.user, "created")],
        createdAt: new Date().toISOString(),
      } as Omit<SalesReturnRow, "id">);
      deliveries.update(d.id, { status: "returned", activity: [...d.activity, act(guard.user, "returned", row.number)] });
      return created(row);
    }),

    /** Gudang cabang menerima barang retur: salah part → stock (bernilai), reject → reject (tanpa nilai). */
    http.post(`${url}/:id/receive`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const r = load(s, guard.user, String(params.id));
      if (r instanceof Response) return r;
      if (!isWarehouseOf(guard.user, r.branchId)) return forbidden(s, "Hanya gudang cabang ini yang bisa menerima retur.", "Only this branch's warehouse can receive the return.");
      if (r.status !== "submitted") return conflict("invalid_status", s("Retur sudah diproses.", "The return has already been processed."));
      for (const store of ["stock", "reject"] as const) {
        const lines = r.lines.filter((l) => l.refId && (store === "stock" ? l.reason === "wrong_part" : l.reason === "reject")).map((l) => ({ partId: l.refId!, qty: l.qty }));
        if (!lines.length) continue;
        const result = post(
          { type: "RETURN_IN", branchId: r.branchId, store, number: r.number, refType: "salesReturn", refNumber: r.number, counterparty: { kind: "customer", id: r.customerId, name: customers.find(r.customerId)?.name ?? "" }, note: r.note, lines },
          { id: guard.user.id, name: nameOf(guard.user) },
          s,
        );
        if (!Array.isArray(result)) return postError(result);
      }
      return ok(salesReturns.update(r.id, { status: "received", activity: [...r.activity, act(guard.user, "receivedByWarehouse")] }));
    }),

    http.post(`${url}/:id/cancel`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.return.write");
      if (guard.response) return guard.response;
      const r = load(s, guard.user, String(params.id));
      if (r instanceof Response) return r;
      const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!reason?.trim()) return invalid({ reason: [s("Alasan wajib diisi.", "A reason is required.")] });
      if (r.status !== "submitted") return conflict("invalid_status", s("Retur yang sudah diterima gudang tidak bisa dibatalkan.", "A return received by the warehouse cannot be cancelled."));
      const updated = salesReturns.update(r.id, { status: "cancelled", activity: [...r.activity, act(guard.user, "cancelled", reason)] })!;
      // SJ kembali "Diterima" bila tidak ada retur aktif lain.
      if (!salesReturns.all().some((x) => x.deliveryId === r.deliveryId && x.status !== "cancelled")) deliveries.update(r.deliveryId, { status: "received" });
      return ok(updated);
    }),

    /** SO pengganti untuk baris yang diretur (harga dari SO asal). */
    http.post(`${url}/:id/replacement-order`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.order.write");
      if (guard.response) return guard.response;
      const r = load(s, guard.user, String(params.id));
      if (r instanceof Response) return r;
      if (r.replacementSoId) return conflict("already_replaced", s("SO pengganti sudah dibuat.", "A replacement order already exists."));
      const src = orders.find(r.soId);
      if (!src) return notFound(s("SO asal tidak ditemukan.", "Original order not found."));
      const lines = r.lines.map((l) => {
        const o = src.lines.find((x) => x.id === l.soLineId)!;
        return { ...o, id: `${o.id}-r`, qty: l.qty };
      });
      const calc = withTotals(lines, src.discountPct, src.ppn);
      const now = new Date();
      const so = orders.insert({
        ...src,
        id: undefined,
        number: issueNumber("salesOrder", branches.find(src.branchId)?.code ?? "", now) ?? "SO",
        quotationId: undefined,
        quotationNumber: undefined,
        replacementOf: r.number,
        status: "open",
        date: now.toISOString().slice(0, 10),
        lines: calc.lines,
        totals: calc.totals,
        cancel: undefined,
        activity: [act(guard.user, "replacementCreated", r.number)],
        createdAt: now.toISOString(),
      } as Omit<SalesOrderRow, "id">);
      salesReturns.update(r.id, { replacementSoId: so.id, activity: [...r.activity, act(guard.user, "replacementCreated", so.number)] });
      return created(presentOrder(so));
    }),

    /** Customer 360 — dokumen penjualan customer dalam cakupan user. */
    http.get(`${base}/sales/customers/:id/overview`, ({ request, params }) => {
      const guard = requireAuth(request, "sales.quotation.read");
      if (guard.response) return guard.response;
      const id = String(params.id);
      if (!customers.find(id)) return notFound(say(request)("Customer tidak ditemukan.", "Customer not found."));
      const since = new Date(Date.now() - 365 * 86_400_000).toISOString();
      const qs = quotations.where((q) => q.customerId === id && canSee(guard.user, q));
      const sos = orders.where((o) => o.customerId === id && canSee(guard.user, o)).map(presentOrder);
      const closed = qs.filter((q) => q.status === "won" || q.status === "lost");
      return ok({
        orderValue12m: sumDecimals(sos.filter((o) => o.status !== "cancelled" && o.createdAt >= since).map((o): string => o.totals.total).concat("0")),
        openQuotations: qs.filter((q) => q.status === "created" || q.status === "negotiation" || q.status === "waiting_approval").length,
        winRate: closed.length ? String(Math.round((closed.filter((q) => q.status === "won").length / closed.length) * 100)) : "0",
        quotations: qs.map((q) => ({ id: q.id, number: q.revision ? `${q.number}-R${q.revision}` : q.number, status: q.status, total: q.totals.total, date: q.date })),
        orders: sos.map((o) => ({ id: o.id, number: o.number, status: o.displayStatus, total: o.totals.total, date: o.date })),
        deliveries: deliveries.where((d) => d.customerId === id && canSee(guard.user, d)).map((d) => ({ id: d.id, number: d.number, status: d.status, date: d.createdAt })),
        returns: salesReturns.where((r) => r.customerId === id && canSee(guard.user, r)).map((r) => ({ id: r.id, number: r.number, status: r.status, date: r.createdAt })),
      });
    }),
  ];
}
