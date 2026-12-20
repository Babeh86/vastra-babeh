/**
 * Backend palsu dokumen gudang dari pabrik + layar tugas (003 revisi, 013):
 *  - Bon Pengambilan: PPIC buat → Warehouse setujui (boleh sebagian) → stok keluar ke produksi.
 *  - Bon Simpan: Production buat → PPIC setujui → Warehouse terima → masuk FG/WIP; penerima dicatat.
 *  - Layar tugas: agregat picking SJ, goods receipt, bon pengambilan, bon simpan + KPI, riwayat,
 *    filter, dan penugasan ringan (pemilik/prioritas/catatan).
 */
import { conflict, http, invalid, notFound, ok, readListQuery, requireAuth, say, type DemoUser } from "@ozwals/mock-server";
import { parts } from "./master/parts.mock";
import { users } from "./master/users.mock";
import { deliveries } from "./sales/state";
import { branchOf, pageOf } from "./inventory/inventory.mock";
import { post } from "./inventory/state";
import { bonPengambilan as bpCol, bonSimpan as bsCol, goodsReceipts, materialReturns, purchaseOrders, taskMeta, vendorReturns, type BonPengambilan, type BonProof, type BonSimpan, type TaskMeta, type TaskPriority } from "./erp/state";

export type { BonLine, BonPengambilan, BonSimpan } from "./erp/state";

const nameOf = (u: DemoUser) => users.find(u.id)?.name ?? u.name;
const canAct = (u: DemoUser, branchId: string) => {
  const own = branchOf(u);
  return own === null || own === branchId;
};
const PRIORITIES: TaskPriority[] = ["normal", "high", "urgent"];
const HISTORY_LIMIT = 100;
const today = () => new Date().toISOString().slice(0, 10);

type TaskRow = {
  id: string;
  kind: "picking" | "receipt" | "picking_slip" | "storage_slip" | "vendor_return";
  number: string;
  label: string;
  branchId: string;
  href: string;
  count: number;
  /** Tanggal acuan untuk filter rentang. */
  at: string;
};

type HistoryRow = {
  id: string;
  refId: string;
  kind: TaskRow["kind"];
  number: string;
  label: string;
  branchId: string;
  result: "picked" | "received" | "returned" | "approved" | "rejected" | "gr_approved" | "gr_replacement";
  actor: string;
  at: string;
  href: string;
};

/** Semua tugas aktif (belum selesai) untuk cabang user. */
function activeTasks(user: DemoUser): TaskRow[] {
  const own = branchOf(user);
  const rows: TaskRow[] = [];

  for (const d of deliveries.all()) {
    if (d.status !== "picking") continue;
    if (own && d.branchId !== own) continue;
    rows.push({ id: `pick-${d.id}`, kind: "picking", number: d.number, label: "Picking SJ", branchId: d.branchId, href: `/sales/deliveries/${d.id}`, count: 1, at: d.createdAt?.slice(0, 10) ?? today() });
  }
  for (const po of purchaseOrders.all()) {
    if (po.status !== "sent" && po.status !== "partial") continue;
    const branchId = po.destinationBranchId ?? "";
    if (own && branchId !== own) continue;
    rows.push({ id: `gr-${po.id}`, kind: "receipt", number: po.number, label: "Goods receipt", branchId, href: "/warehouse/receipts", count: 1, at: po.expectedDate });
  }
  for (const b of bpCol.all()) {
    if (b.status !== "submitted") continue;
    if (own && b.branchId !== own) continue;
    rows.push({ id: `bp-${b.id}`, kind: "picking_slip", number: b.number, label: `Bon pengambilan · ${b.woNumber}`, branchId: b.branchId, href: "/warehouse/tasks", count: 1, at: b.createdAt.slice(0, 10) });
  }
  for (const b of bsCol.all()) {
    if (b.status !== "approved") continue;
    if (own && b.branchId !== own) continue;
    rows.push({ id: `bs-${b.id}`, kind: "storage_slip", number: b.number, label: `Bon simpan · ${b.woNumber}`, branchId: b.branchId, href: `/warehouse/bon-simpan/${b.id}`, count: 1, at: b.createdAt.slice(0, 10) });
  }
  // WIP: retur reject ke vendor — draft menunggu dikirim.
  for (const r of vendorReturns.all()) {
    if (r.status !== "draft") continue;
    if (own && r.branchId !== own) continue;
    rows.push({ id: `vret-${r.id}`, kind: "vendor_return", number: r.number, label: `Retur reject ${r.vendorName}`, branchId: r.branchId, href: `/warehouse/returns/${r.id}`, count: 1, at: r.createdAt.slice(0, 10) });
  }
  return rows;
}

/** KPI dari dokumen sumber, bukan dari agregat daftar tugas. */
function summaryOf(user: DemoUser) {
  const own = branchOf(user);
  const mine = (branchId: string | undefined) => !own || branchId === own;
  return {
    picking: deliveries.all().filter((d) => d.status === "picking" && mine(d.branchId)).length,
    receipt: purchaseOrders.all().filter((p) => (p.status === "sent" || p.status === "partial") && mine(p.destinationBranchId)).length,
    picking_slip: bpCol.all().filter((b) => b.status === "submitted" && mine(b.branchId)).length,
    storage_slip: bsCol.all().filter((b) => b.status === "approved" && mine(b.branchId)).length,
    vendor_return: vendorReturns.all().filter((r) => r.status === "draft" && mine(r.branchId)).length,
  };
}

/** Riwayat tugas selesai, terbaru dulu. */
function historyOf(user: DemoUser): HistoryRow[] {
  const rows: HistoryRow[] = [];

  for (const d of deliveries.all()) {
    if (d.status !== "in_transit" && d.status !== "received" && d.status !== "returned") continue;
    if (!canAct(user, d.branchId)) continue;
    const last = [...d.activity].reverse().find((a) => a.action === "picked" || a.action === "received" || a.action === "returned") ?? d.activity[d.activity.length - 1];
    rows.push({
      id: `h-pick-${d.id}`, refId: d.id, kind: "picking", number: d.number, label: "Picking SJ", branchId: d.branchId,
      result: d.status === "in_transit" ? "picked" : d.status === "received" ? "received" : "returned",
      actor: last?.userName ?? "—", at: last?.at ?? d.createdAt ?? new Date().toISOString(),
      href: `/sales/deliveries/${d.id}`,
    });
  }
  for (const gr of goodsReceipts.all()) {
    if (gr.status !== "approved" && gr.status !== "replacement") continue;
    if (gr.destinationBranchId && !canAct(user, gr.destinationBranchId)) continue;
    rows.push({
      id: `h-gr-${gr.id}`, refId: gr.id, kind: "receipt", number: gr.number, label: gr.poNumber, branchId: gr.destinationBranchId ?? "",
      result: gr.status === "approved" ? "gr_approved" : "gr_replacement",
      actor: gr.decidedBy ?? gr.recordedBy, at: `${gr.receivedAt}T00:00:00.000Z`,
      href: `/purchase/receipts/${gr.id}`,
    });
  }
  for (const b of bpCol.all()) {
    if (b.status === "submitted") continue;
    if (!canAct(user, b.branchId)) continue;
    rows.push({
      id: `h-bp-${b.id}`, refId: b.id, kind: "picking_slip", number: b.number, label: `Bon pengambilan · ${b.woNumber}`, branchId: b.branchId,
      result: b.status === "approved" ? "approved" : "rejected",
      actor: b.approvedBy ?? "Gudang", at: b.approvedAt ?? b.createdAt,
      href: "/warehouse/tasks",
    });
  }
  for (const b of bsCol.all()) {
    if (b.status !== "received") continue;
    if (!canAct(user, b.branchId)) continue;
    rows.push({
      id: `h-bs-${b.id}`, refId: b.id, kind: "storage_slip", number: b.number, label: `Bon simpan · ${b.woNumber}`, branchId: b.branchId,
      result: "received", actor: b.receivedBy ?? "Gudang", at: b.receivedAt ?? b.createdAt,
      href: `/warehouse/bon-simpan/${b.id}`,
    });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, HISTORY_LIMIT);
}

function metaOf(taskId: string): TaskMeta | undefined {
  return taskMeta.all().find((m) => m.taskId === taskId);
}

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
     * Setujui bon pengambilan (013). Boleh sebagian: qty per item ≤ diminta; bila ada kekurangan
     * alasan wajib. Nama penerima wajib; foto/catatan opsional. Stok keluar sebesar qty disetujui.
     */
    http.post(`${bpUrl}/:id/approve`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const b = bpCol.find(String(params.id));
      if (!b) return notFound(s("Bon pengambilan tidak ditemukan.", "Picking slip not found."));
      if (!canAct(g.user, b.branchId)) return conflict("forbidden_branch", s("Hanya gudang cabang ini yang boleh menyetujui.", "Only this branch's warehouse may approve."));
      if (b.status !== "submitted") return conflict("invalid_status", s("Bon ini sudah diproses.", "This slip is already processed."));

      const body = (await request.json().catch(() => ({}))) as {
        lines?: { partCode?: string; qty?: string }[];
        reason?: string;
        receiverName?: string;
        proof?: BonProof[];
        note?: string;
      };
      const errors: Record<string, string[]> = {};
      const approvedLines = b.lines.map((l, i) => {
        const asked = body.lines?.find((x) => x.partCode === l.partCode) ?? body.lines?.[i];
        const qty = asked?.qty ?? l.qty;
        if (!/^\d+(\.\d+)?$/.test(qty) || Number(qty) < 0 || Number(qty) > Number(l.qty)) {
          errors[`lines.${i}.qty`] = [s(`Qty disetujui harus 0–${l.qty}.`, `Approved qty must be 0–${l.qty}.`)];
        }
        return { ...l, approvedQty: qty };
      });
      const shortage = approvedLines.some((l) => Number(l.approvedQty) < Number(l.qty));
      const receiverName = body.receiverName?.trim() ?? "";
      if (approvedLines.every((l) => Number(l.approvedQty) === 0)) errors.lines = [s("Minimal satu item disetujui; gunakan Tolak untuk menolak semua.", "Approve at least one item; use Reject to decline all.")];
      if (shortage && !body.reason?.trim()) errors.reason = [s("Alasan wajib bila qty kurang dari permintaan.", "A reason is required when qty is less than requested.")];
      if (!receiverName) errors.receiverName = [s("Nama penerima wajib.", "Receiver name is required.")];
      if (Object.keys(errors).length) return invalid(errors);

      const lines = approvedLines
        .filter((l) => Number(l.approvedQty) > 0)
        .map((l) => ({ partId: parts.all().find((p) => p.code === l.partCode)?.id ?? "", qty: l.approvedQty! }));
      const r = post({ type: "PROD_ISSUE", branchId: b.branchId, store: "stock", number: b.number, refType: "pickingSlip", refNumber: b.number, counterparty: { kind: "production", name: "Produksi" }, projectNumber: b.projectNumber, lines }, { id: g.user.id, name: nameOf(g.user) }, s);
      if (!Array.isArray(r)) return conflict(r.code, r.message);
      const next: BonPengambilan = {
        ...b,
        status: "approved",
        lines: approvedLines,
        approvedBy: nameOf(g.user),
        approvedAt: new Date().toISOString(),
        partialReason: shortage ? body.reason!.trim() : undefined,
        receiverName,
        proof: (body.proof ?? []).filter((p) => p.name).map((p) => ({ name: p.name, size: Number(p.size ?? 0), type: p.type ?? "application/octet-stream" })),
        note: body.note?.trim() || undefined,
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
      if (!body.reason?.trim()) return invalid({ reason: [s("Alasan penolakan wajib.", "A rejection reason is required.")] });
      const next: BonPengambilan = {
        ...b,
        status: "rejected",
        rejectedReason: body.reason.trim(),
        approvedBy: nameOf(g.user),
        approvedAt: new Date().toISOString(),
      };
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

    http.get(`${bsUrl}/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const b = bsCol.find(String(params.id));
      if (!b) return notFound(s("Bon simpan tidak ditemukan.", "Storage slip not found."));
      if (!canAct(g.user, b.branchId)) return conflict("forbidden_branch", s("Bon ini milik cabang lain.", "This slip belongs to another branch."));
      return ok(b);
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
      // Penerima dicatat otomatis dari user yang menekan Terima (013).
      const next: BonSimpan = { ...b, status: "received", receivedBy: nameOf(g.user), receivedAt: new Date().toISOString() };
      bsCol.update(b.id, next);
      return ok(next);
    }),

    // ── Layar tugas ──
    http.get(`${base}/warehouse/tasks/summary`, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      return ok(summaryOf(g.user));
    }),

    http.get(`${base}/warehouse/tasks/history`, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const from = q.filter?.from ?? "";
      const to = q.filter?.to ?? "";
      const rows = historyOf(g.user).filter((r) => (!from || r.at.slice(0, 10) >= from) && (!to || r.at.slice(0, 10) <= to));
      return ok(rows);
    }),

    /** Penugasan ringan: pemilik, prioritas, catatan. Kunci = taskId. */
    http.put(`${base}/warehouse/tasks/:taskId/meta`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "warehouse.movement.write");
      if (g.response) return g.response;
      const taskId = String(params.taskId);
      const body = (await request.json().catch(() => ({}))) as { assignee?: string; priority?: string; note?: string };
      const errors: Record<string, string[]> = {};
      const priority = (body.priority ?? "normal") as TaskPriority;
      if (!PRIORITIES.includes(priority)) errors.priority = [s("Prioritas tidak dikenal.", "Unknown priority.")];
      const assignee = body.assignee?.trim() || undefined;
      if (assignee) {
        const person = users.all().find((u) => u.name.toLowerCase() === assignee.toLowerCase());
        if (!person) errors.assignee = [s("Nama tidak ada di daftar user.", "Name is not in the user list.")];
        else if (!canAct(g.user, person.branchId ?? "")) errors.assignee = [s("User ini bukan dari cabang tugas.", "This user is not from the task's branch.")];
      }
      if (Object.keys(errors).length) return invalid(errors);
      const existing = taskMeta.all().find((m) => m.taskId === taskId);
      const row = { taskId, assignee, priority, note: body.note?.trim() || undefined };
      const saved = existing ? taskMeta.update(existing.id, { ...existing, ...row })! : taskMeta.insert(row);
      return ok(saved);
    }),

    http.get(`${base}/warehouse/tasks`, ({ request }) => {
      const g = requireAuth(request, "warehouse.movement.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const from = q.filter?.from ?? "";
      const to = q.filter?.to ?? "";
      const kind = q.filter?.kind ?? "";
      const branchId = q.filter?.branchId ?? "";
      const at = (q.search ?? "").toLowerCase();

      const rows = activeTasks(g.user)
        // Hanya Superadmin yang boleh melihat cabang lain lewat filter.
        .filter((t) => !branchId || (branchOf(g.user) === null && t.branchId === branchId) || t.branchId === branchOf(g.user))
        .filter((t) => !kind || t.kind === kind)
        .filter((t) => (!from || t.at >= from) && (!to || t.at <= to))
        .filter((t) => !at || t.number.toLowerCase().includes(at) || t.label.toLowerCase().includes(at))
        .map((t) => {
          const meta = metaOf(t.id);
          return { ...t, assignee: meta?.assignee, priority: meta?.priority ?? "normal", note: meta?.note };
        });

      return ok(rows);
    }),
  ];
}

export function bonHandlers(base: string) {
  return warehouseTaskHandlers(base);
}