/**
 * Backend palsu dokumen gudang dari pabrik + layar tugas (003 revisi):
 *  - Bon Pengambilan: PPIC buat → Warehouse setujui → stok keluar ke produksi (PROD_ISSUE).
 *  - Bon Simpan: Production buat → PPIC setujui → Warehouse terima → masuk FG/WIP per project.
 *  - Layar tugas: agregat picking SJ (005), goods receipt (009), bon pengambilan, bon simpan.
 */
import { conflict, http, invalid, notFound, ok, readListQuery, requireAuth, say, type DemoUser } from "@ozwals/mock-server";
import { parts } from "./master/parts.mock";
import { users } from "./master/users.mock";
import { deliveries } from "./sales/state";
import { branchOf, pageOf } from "./inventory/inventory.mock";
import { post, qtyOf } from "./inventory/state";
import { compareDecimal } from "@ozwals/utils";
import { bonPengambilan as bpCol, bonSimpan as bsCol, materialReturns, purchaseOrders, vendorReturns, type BonPengambilan, type BonSimpan } from "./erp/state";

export type { BonLine, BonPengambilan, BonSimpan } from "./erp/state";

const nameOf = (u: DemoUser) => users.find(u.id)?.name ?? u.name;
const canAct = (u: DemoUser, branchId: string) => {
  const own = branchOf(u);
  return own === null || own === branchId;
};

export function warehouseTaskHandlers(base: string) {
  const bpUrl = `${base}/warehouse/bon-pengambilan`;
  const bsUrl = `${base}/warehouse/bon-simpan`;

  return [
    // ── Bon Pengambilan ──
    http.get(bpUrl, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = bpCol.all().filter((b) => (!q.filter?.branchId || b.branchId === q.filter.branchId) && (!q.filter?.status || b.status === q.filter.status));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "number:desc" }, { number: (b) => b.number });
      return ok(page, { pagination });
    }),
    http.get(`${bpUrl}/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const b = bpCol.find(String(params.id));
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      return ok({ ...b, returns: materialReturns.where((r) => r.bonId === b.id) });
    }),

    /**
     * Setujui bon — boleh sebagian. `lines` opsional: qty yang benar-benar dikeluarkan gudang
     * (default = qty diminta, dibatasi stok tersedia). Stok keluar sebesar qty itu saja.
     */
    http.post(`${bpUrl}/:id/approve`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const b = bpCol.find(String(params.id));
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      if (!canAct(g.user, b.branchId)) return conflict("forbidden_branch", s("Hanya gudang cabang ini yang boleh menyetujui.", "Only this branch's warehouse may approve."));
      if (b.status !== "submitted") return conflict("invalid_status", s("Bon ini sudah diproses.", "This slip is already processed."));
      const body = (await request.json().catch(() => ({}))) as { lines?: { partCode: string; qty: string }[] };
      const wanted = new Map((body.lines ?? []).map((l) => [l.partCode, l.qty]));
      const errors: Record<string, string[]> = {};
      const issued = b.lines.map((l, i) => {
        const part = parts.all().find((p) => p.code === l.partCode);
        const stock = part ? qtyOf(part.id, b.branchId, "stock") : "0";
        const asked = wanted.has(l.partCode) ? wanted.get(l.partCode)! : l.qty;
        if (!/^\d+(\.\d+)?$/.test(asked)) errors[`lines.${i}.qty`] = [s("Qty tidak valid.", "Invalid qty.")];
        else if (compareDecimal(asked, l.qty) === 1) errors[`lines.${i}.qty`] = [s(`Maksimal ${Number(l.qty)}.`, `At most ${Number(l.qty)}.`)];
        else if (compareDecimal(asked, stock) === 1) errors[`lines.${i}.qty`] = [s(`Stok hanya ${Number(stock)}.`, `Only ${Number(stock)} in stock.`)];
        return { part, partCode: l.partCode, partName: l.partName, qty: l.qty, issuedQty: asked, uom: l.uom };
      });
      if (Object.keys(errors).length) return invalid(errors);
      const stockLines = issued.filter((l) => Number(l.issuedQty) > 0).map((l) => ({ partId: l.part?.id ?? "", qty: l.issuedQty }));
      if (stockLines.length) {
        const r = post({ type: "PROD_ISSUE", branchId: b.branchId, store: "stock", number: b.number, refType: "pickingSlip", refNumber: b.number, counterparty: { kind: "production", name: "Produksi" }, projectNumber: b.projectNumber, lines: stockLines }, { id: g.user.id, name: nameOf(g.user) }, s);
        if (!Array.isArray(r)) return conflict(r.code, r.message);
      }
      const next: BonPengambilan = {
        ...b,
        status: "approved",
        issuedAt: new Date().toISOString(),
        issuedBy: nameOf(g.user),
        lines: issued.map((l) => ({ partCode: l.partCode, partName: l.partName, qty: l.qty, issuedQty: l.issuedQty, uom: l.uom })),
      };
      bpCol.update(b.id, next);
      return ok(next);
    }),

    http.post(`${bpUrl}/:id/reject`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const b = bpCol.find(String(params.id));
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      if (b.status !== "submitted") return conflict("invalid_status", s("Bon ini sudah diproses.", "This slip is already processed."));
      const body = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!body.reason?.trim()) return invalid({ reason: [s("Alasan penolakan wajib diisi.", "A rejection reason is required.")] });
      const next: BonPengambilan = { ...b, status: "rejected", rejectedReason: body.reason.trim() };
      bpCol.update(b.id, next);
      return ok(next);
    }),

    // ── Bon Simpan ──
    http.get(bsUrl, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = bsCol.all().filter((b) => (!q.filter?.branchId || b.branchId === q.filter.branchId) && (!q.filter?.status || b.status === q.filter.status));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "number:desc" }, { number: (b) => b.number });
      return ok(page, { pagination });
    }),

    http.post(`${bsUrl}/:id/receive`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const b = bsCol.find(String(params.id));
      if (!b) return notFound(s("Bon simpan tidak ditemukan.", "Storage slip not found."));
      if (!canAct(g.user, b.branchId)) return conflict("forbidden_branch", s("Hanya gudang cabang ini yang boleh menerima.", "Only this branch's warehouse may receive."));
      if (b.status !== "approved") return conflict("invalid_status", s("Bon simpan belum disetujui PPIC.", "The storage slip is not yet approved by PPIC."));
      const lines = b.lines.map((l) => {
        const part = parts.all().find((p) => p.code === l.partCode);
        return { partId: part?.id ?? "", qty: l.qty, unitCost: l.unitCost ?? "0" };
      });
      const r = post({ type: "PROD_RECEIPT", branchId: b.branchId, store: b.store, number: b.number, refType: "storageSlip", refNumber: b.number, counterparty: { kind: "production", name: "Produksi" }, projectNumber: b.projectNumber, lines }, { id: g.user.id, name: nameOf(g.user) }, s);
      if (!Array.isArray(r)) return conflict(r.code, r.message);
      const next: BonSimpan = { ...b, status: "received" };
      bsCol.update(b.id, next);
      return ok(next);
    }),

    // ── Layar tugas (agregat) ──
    http.get(`${base}/warehouse/tasks`, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const own = branchOf(g.user);
      const tasks: { id: string; kind: string; number: string; label: string; branchId: string; href: string; count: number }[] = [];

      // Picking SJ (005): surat jalan menunggu picking di cabang user.
      for (const d of deliveries.all()) {
        if (d.status !== "picking") continue;
        if (own && d.branchId !== own) continue;
        tasks.push({ id: `pick-${d.id}`, kind: "picking", number: d.number, label: "Picking SJ", branchId: d.branchId, href: "/sales/deliveries", count: 1 });
      }
      // Goods Receipt (009): PO dikirim/partial menuju cabang user.
      for (const po of purchaseOrders.all()) {
        if (po.status !== "sent" && po.status !== "partial") continue;
        const branchId = po.destinationBranchId ?? "";
        if (own && branchId !== own) continue;
        tasks.push({ id: `gr-${po.id}`, kind: "receipt", number: po.number, label: "Goods receipt", branchId, href: "/purchase/orders", count: 1 });
      }
      // Bon pengambilan (007): menunggu persetujuan Warehouse.
      for (const b of bpCol.all()) {
        if (b.status !== "submitted") continue;
        if (own && b.branchId !== own) continue;
        tasks.push({ id: `bp-${b.id}`, kind: "picking_slip", number: b.number, label: `Bon pengambilan · ${b.woNumber}`, branchId: b.branchId, href: `/warehouse/bon-pengambilan/${b.id}`, count: 1 });
      }
      // Bon simpan (008): menunggu penerimaan Warehouse (sudah disetujui PPIC).
      for (const b of bsCol.all()) {
        if (b.status !== "approved") continue;
        if (own && b.branchId !== own) continue;
        tasks.push({ id: `bs-${b.id}`, kind: "storage_slip", number: b.number, label: `Bon simpan · ${b.woNumber}`, branchId: b.branchId, href: "/warehouse/tasks", count: 1 });
      }
      // Retur reject ke vendor: draft menunggu dikirim.
      for (const r of vendorReturns.all()) {
        if (r.status !== "draft") continue;
        if (own && r.branchId !== own) continue;
        tasks.push({ id: `vret-${r.id}`, kind: "vendor_return", number: r.number, label: `Retur reject ${r.vendorName}`, branchId: r.branchId, href: `/warehouse/returns/${r.id}`, count: 1 });
      }
      return ok(tasks);
    }),
  ];
}

export function bonHandlers(base: string) {
  return warehouseTaskHandlers(base);
}
