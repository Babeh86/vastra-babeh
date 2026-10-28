/**
 * Backend palsu /warehouse/vendor-returns — retur barang reject pembelian ke vendor (003 revisi).
 * Dibuat dari Goods Receipt, berstatus draft → sent; saat dikirim stok gudang reject berkurang
 * (store reject tanpa nilai, PO tetap sama).
 */
import { conflict, created, http, invalid, noContent, notFound, ok, readListQuery, requireAuth, say, type DemoUser } from "@ozwals/mock-server";
import { compareDecimal } from "@ozwals/utils";
import { parts } from "./master/parts.mock";
import { users } from "./master/users.mock";
import { branchOf, pageOf } from "./inventory/inventory.mock";
import { post } from "./inventory/state";
import { issueNumber } from "./settings.mock";
import { goodsReceipts, vendorReturns, type VendorReturn } from "./erp/state";

const nameOf = (u: DemoUser) => users.find(u.id)?.name ?? u.name;
const isWarehouseOf = (u: DemoUser, branchId: string) => {
  const own = branchOf(u);
  return own === null || own === branchId;
};

export function vendorReturnHandlers(base: string) {
  const url = `${base}/warehouse/vendor-returns`;

  /** Sisa reject per baris GR yang belum diretur (dokumen `sent`). */
  const returnedOf = (grId: string, partCode: string) =>
    vendorReturns
      .where((r) => r.grId === grId && r.status === "sent")
      .flatMap((r) => r.lines)
      .filter((l) => l.partCode === partCode)
      .reduce((n, l) => n + Number(l.qty || 0), 0);

  const load = (s: ReturnType<typeof say>, u: DemoUser, id: string) => {
    const r = vendorReturns.find(id);
    return r && isWarehouseOf(u, r.branchId) ? r : notFound(s("Retur vendor tidak ditemukan.", "Vendor return not found."));
  };

  return [
    http.get(url, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const search = q.search?.toLowerCase();
      const rows = vendorReturns
        .all()
        .filter((r) => isWarehouseOf(g.user, r.branchId))
        .filter((r) => !q.filter?.status || r.status === q.filter.status)
        .filter((r) => !search || r.number.toLowerCase().includes(search) || r.poNumber.toLowerCase().includes(search) || r.vendorName.toLowerCase().includes(search));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (r) => r.createdAt, number: (r) => r.number });
      return ok(page, { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const r = load(s, g.user, String(params.id));
      return r instanceof Response ? r : ok(r);
    }),

    /** Buat draft dari sebuah Goods Receipt (qty dibatasi sisa reject). */
    http.post(url, async ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const body = (await request.json()) as { grId?: string; lines?: { partCode: string; qty: string }[]; note?: string };
      const gr = goodsReceipts.find(body.grId ?? "");
      if (!gr) return notFound(s("Goods Receipt tidak ditemukan.", "Goods receipt not found."));
      const branchId = gr.destinationBranchId ?? branchOf(g.user) ?? "br-jkt";
      if (!isWarehouseOf(g.user, branchId)) return conflict("forbidden_branch", s("Hanya gudang tujuan penerimaan ini yang boleh membuat retur.", "Only this receipt's destination warehouse may create the return."));
      const errors: Record<string, string[]> = {};
      const rejectLines = gr.lines.filter((l) => Number(l.reject) > 0);
      if (!rejectLines.length) return conflict("no_reject", s("Penerimaan ini tidak punya barang reject.", "This receipt has no rejected goods."));
      const input = body.lines?.length ? body.lines : rejectLines.map((l) => ({ partCode: l.partCode ?? l.partName, qty: l.reject }));
      const lines = input
        .filter((l) => Number(l.qty) > 0)
        .map((l, i) => {
          const grLine = rejectLines.find((x) => (x.partCode ?? x.partName) === l.partCode);
          if (!grLine) {
            errors[`lines.${i}.partCode`] = [s("Barang ini tidak reject pada penerimaan tersebut.", "This item was not rejected on that receipt.")];
            return null;
          }
          const left = Number(grLine.reject) - returnedOf(gr.id, l.partCode);
          if (!/^\d+(\.\d+)?$/.test(l.qty) || compareDecimal(l.qty, String(left)) === 1) {
            errors[`lines.${i}.qty`] = [s(`Maksimal ${Math.max(0, left)}.`, `At most ${Math.max(0, left)}.`)];
          }
          return { partCode: l.partCode, partName: grLine.partName, qtyRejected: grLine.reject, qty: l.qty };
        })
        .filter((l): l is { partCode: string; partName: string; qtyRejected: string; qty: string } => l !== null);
      if (!lines.length) errors.lines = [s("Pilih minimal satu barang dengan qty.", "Choose at least one item with a qty.")];
      if (Object.keys(errors).length) return invalid(errors);
      const now = new Date();
      const row = vendorReturns.insert({
        number: issueNumber("rejectReturn", branchesCode(branchId), now) ?? `RRV/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${String(vendorReturns.all().length + 1).padStart(4, "0")}`,
        grId: gr.id,
        grNumber: gr.number,
        poNumber: gr.poNumber,
        vendorName: gr.vendorName,
        branchId,
        status: "draft",
        lines,
        note: body.note?.trim() || undefined,
        createdBy: nameOf(g.user),
        createdAt: now.toISOString(),
      });
      return created(row);
    }),

    /** Ubah draft (baris & catatan). */
    http.put(`${url}/:id`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const r = load(s, g.user, String(params.id));
      if (r instanceof Response) return r;
      if (r.status !== "draft") return conflict("invalid_status", s("Retur yang sudah dikirim tidak bisa diubah.", "A sent return cannot be changed."));
      const body = (await request.json()) as { lines?: { partCode: string; qty: string }[]; note?: string };
      const errors: Record<string, string[]> = {};
      const lines = (body.lines ?? [])
        .filter((l) => Number(l.qty) > 0)
        .map((l, i) => {
          const existing = r.lines.find((x) => x.partCode === l.partCode);
          if (!existing) {
            errors[`lines.${i}.partCode`] = [s("Barang tidak ada di retur ini.", "This item is not on the return.")];
            return null;
          }
          const left = Number(existing.qtyRejected) - returnedOf(r.grId, l.partCode);
          if (compareDecimal(l.qty, String(left)) === 1) errors[`lines.${i}.qty`] = [s(`Maksimal ${Math.max(0, left)}.`, `At most ${Math.max(0, left)}.`)];
          return { ...existing, qty: l.qty };
        })
        .filter((l): l is VendorReturn["lines"][number] => l !== null);
      if (!lines.length) errors.lines = [s("Pilih minimal satu barang dengan qty.", "Choose at least one item with a qty.")];
      if (Object.keys(errors).length) return invalid(errors);
      return ok(vendorReturns.update(r.id, { lines, note: body.note?.trim() || undefined }));
    }),

    /** Kirim ke vendor: stok gudang reject berkurang sebesar qty retur. */
    http.post(`${url}/:id/send`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const r = load(s, g.user, String(params.id));
      if (r instanceof Response) return r;
      if (r.status !== "draft") return conflict("invalid_status", s("Retur ini sudah dikirim.", "This return was already sent."));
      const lines = r.lines
        .map((l) => {
          const part = parts.all().find((p) => p.code === l.partCode);
          return part ? { partId: part.id, qty: l.qty } : null;
        })
        .filter((l): l is { partId: string; qty: string } => l !== null);
      if (!lines.length) return conflict("no_lines", s("Retur tidak punya barang.", "The return has no items."));
      const result = post(
        { type: "MANUAL_OUT", branchId: r.branchId, store: "reject", number: r.number, refType: "vendorReturn", refNumber: r.number, counterparty: { kind: "supplier", name: r.vendorName }, note: r.note, lines },
        { id: g.user.id, name: nameOf(g.user) },
        s,
      );
      if (!Array.isArray(result)) return conflict(result.code, result.message);
      return ok(vendorReturns.update(r.id, { status: "sent", sentAt: new Date().toISOString(), sentBy: nameOf(g.user) }));
    }),

    http.delete(`${url}/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const r = load(s, g.user, String(params.id));
      if (r instanceof Response) return r;
      if (r.status !== "draft") return conflict("invalid_status", s("Retur yang sudah dikirim tidak bisa dihapus.", "A sent return cannot be deleted."));
      vendorReturns.remove(r.id);
      return noContent();
    }),
  ];
}

/** Kode cabang untuk token `{BRANCH}`. */
function branchesCode(branchId: string): string {
  return { "br-jkt": "JKT", "br-sby": "SBY", "br-mdn": "MDN" }[branchId] ?? "";
}
