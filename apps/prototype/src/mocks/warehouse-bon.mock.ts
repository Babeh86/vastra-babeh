/**
 * Backend palsu dokumen gudang dari pabrik + layar tugas (003 revisi):
 *  - Bon Pengambilan: PPIC buat → Warehouse setujui → stok keluar ke produksi (PROD_ISSUE).
 *  - Bon Simpan: Production buat → PPIC setujui → Warehouse terima → masuk FG/WIP per project.
 *  - Layar tugas: agregat picking SJ (005), goods receipt (009), bon pengambilan, bon simpan.
 */
import { conflict, http, notFound, ok, readListQuery, requireAuth, say, type DemoUser } from "@ozwals/mock-server";
import { parts } from "./master/parts.mock";
import { categories } from "./master/references.mock";
import { users } from "./master/users.mock";
import { deliveries } from "./sales/state";
import { branchOf, pageOf } from "./inventory/inventory.mock";
import { post } from "./inventory/state";
import { purchaseOrders } from "./erp/state";

export type BonLine = { partCode: string; partName: string; qty: string; unitCost?: string };
export type BonPengambilan = {
  id: string;
  number: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  status: "submitted" | "approved" | "rejected";
  lines: BonLine[];
  requestedBy: string;
  rejectedReason?: string;
  createdAt: string;
};
export type BonSimpan = {
  id: string;
  number: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  store: "wip" | "fg";
  status: "submitted" | "approved" | "received";
  lines: BonLine[];
  createdAt: string;
};

const partName = (code: string) => parts.all().find((p) => p.code === code)?.name ?? code;
/** Part nyata dari master berdasarkan kategori (fallback: part apa pun). */
const partInCat = (catCode: string, idx: number) => {
  const catId = categories.all().find((c) => c.code === catCode)?.id;
  const pool = parts.all().filter((p) => p.categoryId === catId);
  return pool[idx] ?? parts.all()[0]!;
};
const codeIn = (catCode: string, idx: number) => partInCat(catCode, idx).code;

// Seed deterministik dari WO contoh.
const BON_PENGAMBILAN: BonPengambilan[] = [
  {
    id: "bp-1", number: "BPB/2026/10/0001", woNumber: "WO-2610-001", projectNumber: "SO/2026/10/0012", branchId: "br-jkt",
    status: "submitted", requestedBy: "Lina Marlina",
    lines: [
      { partCode: codeIn("PLAT", 3), partName: partName(codeIn("PLAT", 3)), qty: "12" },
      { partCode: codeIn("CONSUMABLE", 0), partName: partName(codeIn("CONSUMABLE", 0)), qty: "8" },
    ],
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  },
  {
    id: "bp-2", number: "BPB/2026/10/0002", woNumber: "WO-2610-003", projectNumber: "SO/2026/10/0011", branchId: "br-jkt",
    status: "submitted", requestedBy: "Lina Marlina",
    lines: [{ partCode: codeIn("PLAT", 5), partName: partName(codeIn("PLAT", 5)), qty: "6" }],
    createdAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
  },
];
const BON_SIMPAN: BonSimpan[] = [
  {
    id: "bs-1", number: "BSB/2026/10/0001", woNumber: "WO-2610-004", projectNumber: "SO/2026/10/0014", branchId: "br-jkt",
    store: "fg", status: "submitted",
    lines: [{ partCode: codeIn("FG", 0), partName: partName(codeIn("FG", 0)), qty: "2", unitCost: "12500000" }],
    createdAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
  },
  {
    id: "bs-2", number: "BSB/2026/10/0002", woNumber: "WO-2610-001", projectNumber: "SO/2026/10/0012", branchId: "br-jkt",
    store: "wip", status: "approved",
    lines: [{ partCode: codeIn("FG", 2), partName: partName(codeIn("FG", 2)), qty: "1", unitCost: "4200000" }],
    createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
  },
];

let bonPengambilan = [...BON_PENGAMBILAN];
let bonSimpan = [...BON_SIMPAN];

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
      const rows = bonPengambilan.filter((b) => (!q.filter?.branchId || b.branchId === q.filter.branchId) && (!q.filter?.status || b.status === q.filter.status));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "number:desc" }, { number: (b) => b.number });
      return ok(page, { pagination });
    }),

    http.post(`${bpUrl}/:id/approve`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const b = bonPengambilan.find((x) => x.id === params.id);
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      if (!canAct(g.user, b.branchId)) return conflict("forbidden_branch", s("Hanya gudang cabang ini yang boleh menyetujui.", "Only this branch's warehouse may approve."));
      if (b.status !== "submitted") return conflict("invalid_status", s("Bon ini sudah diproses.", "This slip is already processed."));
      // Setujui → stok keluar ke produksi (harga Inventory).
      const lines = b.lines.map((l) => {
        const part = parts.all().find((p) => p.code === l.partCode);
        return { partId: part?.id ?? "", qty: l.qty };
      });
      const r = post({ type: "PROD_ISSUE", branchId: b.branchId, store: "stock", number: b.number, refType: "pickingSlip", refNumber: b.number, counterparty: { kind: "production", name: "Produksi" }, projectNumber: b.projectNumber, lines }, { id: g.user.id, name: nameOf(g.user) }, s);
      if (!Array.isArray(r)) return conflict(r.code, r.message);
      const next: BonPengambilan = { ...b, status: "approved" };
      bonPengambilan = bonPengambilan.map((x) => (x.id === b.id ? next : x));
      return ok(next);
    }),

    http.post(`${bpUrl}/:id/reject`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const b = bonPengambilan.find((x) => x.id === params.id);
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      const next: BonPengambilan = { ...b, status: "rejected", rejectedReason: "Ditolak gudang" };
      bonPengambilan = bonPengambilan.map((x) => (x.id === b.id ? next : x));
      return ok(next);
    }),

    // ── Bon Simpan ──
    http.get(bsUrl, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = bonSimpan.filter((b) => (!q.filter?.branchId || b.branchId === q.filter.branchId) && (!q.filter?.status || b.status === q.filter.status));
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "number:desc" }, { number: (b) => b.number });
      return ok(page, { pagination });
    }),

    http.post(`${bsUrl}/:id/receive`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const b = bonSimpan.find((x) => x.id === params.id);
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
      bonSimpan = bonSimpan.map((x) => (x.id === b.id ? next : x));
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
      for (const b of bonPengambilan) {
        if (b.status !== "submitted") continue;
        if (own && b.branchId !== own) continue;
        tasks.push({ id: `bp-${b.id}`, kind: "picking_slip", number: b.number, label: `Bon pengambilan · ${b.woNumber}`, branchId: b.branchId, href: "/warehouse/tasks", count: 1 });
      }
      // Bon simpan (008): menunggu penerimaan Warehouse (sudah disetujui PPIC).
      for (const b of bonSimpan) {
        if (b.status !== "approved") continue;
        if (own && b.branchId !== own) continue;
        tasks.push({ id: `bs-${b.id}`, kind: "storage_slip", number: b.number, label: `Bon simpan · ${b.woNumber}`, branchId: b.branchId, href: "/warehouse/tasks", count: 1 });
      }
      return ok(tasks);
    }),
  ];
}

export function bonHandlers(base: string) {
  return warehouseTaskHandlers(base);
}
