/**
 * Koleksi ERP baru (007–011). Satu seed dibangun sekali per reset lalu dibagi ke tiap koleksi,
 * mengikuti pola modul gudang/penjualan. Modul lain merujuk koleksi ini (mis. Dashboard membaca
 * semua), jadi nomor dokumen konsisten di seluruh aplikasi.
 */
import { createCollection } from "@ozwals/mock-server";
import { buildPpicSeed, type ErpPpicSeed } from "./ppic";
import { orders } from "../sales/state";
import { orderRequestFromOrder } from "./link";
import { buildProductionSeed, type ErpProductionSeed } from "./production";
import { buildPurchaseSeed, type ErpPurchaseSeed } from "./purchase";
import { buildQuoteSeed, type QuoteRound, type QuoteSubmission, type QuoteConclusion } from "./quote";
import { buildAccountingSeed, type ErpAccountingSeed } from "./accounting";
import { buildDashboardSeed, type ErpDashboardSeed } from "./dashboard";
import type { MachineStatus, ProductionWorkOrder } from "@/features/production/production.api";
import type {
  GoodsReceipt,
  PurchaseOrder,
  PurchaseRequest,
} from "@/features/purchase/purchase.api";
import type { Invoice, Payable, Reimbursement } from "@/features/accounting/accounting.api";
import type { Approval, AuditEntry, Notification } from "@/features/dashboard/dashboard.api";
import type { OrderRequest, PpicRevision, WorkOrder } from "@/features/ppic/ppic.api";

/** Baris bon (pengambilan / simpan FG). */
export type BonLine = {
  partCode: string;
  partName: string;
  qty: string;
  uom?: string;
  unitCost?: string;
  /** 013: qty yang disetujui gudang (boleh < qty diminta) — setujui sebagian. */
  approvedQty?: string;
  /** WIP: qty yang benar-benar dikeluarkan gudang (sama dengan approvedQty saat disetujui). */
  issuedQty?: string;
};
export type BonProof = { name: string; size: number; type: string };
export type BonPengambilan = {
  id: string;
  number: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  status: "submitted" | "approved" | "rejected" | "cancelled";
  lines: BonLine[];
  requestedBy: string;
  rejectedReason?: string;
  /** 013: keputusan gudang (boleh sebagian) + bukti terima. */
  approvedBy?: string;
  approvedAt?: string;
  partialReason?: string;
  receiverName?: string;
  proof?: BonProof[];
  note?: string;
  /** WIP: saat barang benar-benar dikeluarkan gudang. */
  issuedAt?: string;
  issuedBy?: string;
  cancel?: { reason: string; by: string; at: string };
  createdAt: string;
};

/** Retur sisa bahan dari produksi ke gudang (kebalikan bon pengambilan). */
export type MaterialReturnLine = { partCode: string; partName: string; qty: string; uom?: string };
export type MaterialReturn = {
  id: string;
  number: string;
  bonId: string;
  bonNumber: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  status: "submitted" | "received" | "cancelled";
  lines: MaterialReturnLine[];
  note?: string;
  requestedBy: string;
  receivedAt?: string;
  receivedBy?: string;
  cancel?: { reason: string; by: string; at: string };
  createdAt: string;
};
/** Retur barang reject pembelian ke vendor (dari Goods Receipt). */
export type VendorReturnLine = {
  partCode: string;
  partName: string;
  uom?: string;
  /** Qty reject pada GR asal. */
  qtyRejected: string;
  /** Qty yang dikembalikan ke vendor. */
  qty: string;
};
export type VendorReturn = {
  id: string;
  number: string;
  grId: string;
  grNumber: string;
  poNumber: string;
  vendorName: string;
  branchId: string;
  status: "draft" | "sent";
  lines: VendorReturnLine[];
  note?: string;
  createdBy: string;
  createdAt: string;
  sentAt?: string;
  sentBy?: string;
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
  /** 013: penerima dicatat otomatis dari user yang menekan Terima. */
  receivedBy?: string;
  receivedAt?: string;
  createdAt: string;
};

/** 013: penugasan ringan per tugas di layar tugas (kunci = taskId). */
export type TaskPriority = "normal" | "high" | "urgent";
export type TaskMeta = {
  id: string;
  taskId: string;
  assignee?: string;
  priority: TaskPriority;
  note?: string;
};

type Bundle = {
  ppic: ErpPpicSeed;
  quote: ReturnType<typeof buildQuoteSeed>;
  production: ErpProductionSeed;
  purchase: ErpPurchaseSeed;
  accounting: ErpAccountingSeed;
  dashboard: ErpDashboardSeed;
};

let seeded: Bundle | null = null;
/** Koleksi pertama yang di-seed memicu pembangunan seluruh bundle; sisanya mengambil potongannya. */
function fresh(): Bundle {
  const ppic = buildPpicSeed();
  const purchase = buildPurchaseSeed(ppic);
  const quote = buildQuoteSeed(purchase.requests, purchase.orders);
  // Tautkan PO contoh ke permintaan yang sudah selesai (terminal menampilkan nomor PO).
  quote.links.forEach((l) => {
    const po = purchase.orders.find((o) => o.id === l.poId);
    if (po) Object.assign(po, { requestId: l.requestId, requestNumber: purchase.requests.find((r) => r.id === l.requestId)?.number });
  });
  const production = buildProductionSeed(ppic);
  const accounting = buildAccountingSeed(purchase);
  const dashboard = buildDashboardSeed(ppic, purchase, accounting);
  return (seeded = { ppic, quote, production, purchase, accounting, dashboard });
}
const take = () => seeded ?? fresh();

// PPIC — koleksi pertama membangun seluruh bundle.
/** Order Request dari SO jalur Engineering: base seed + satu OR per SO Engineering (007). */
function seedOrderRequests(): OrderRequest[] {
  const base = fresh().ppic.requests;
  const existing = new Set(base.map((r) => r.soNumber));
  const derived: OrderRequest[] = [];
  for (const so of orders.all()) {
    if (so.kind !== "engineering" || existing.has(so.number)) continue;
    derived.push(orderRequestFromOrder(so));
  }
  return [...derived, ...base];
}
export const orderRequests = createCollection<OrderRequest>(
  "erp-order-requests",
  seedOrderRequests,
  { searchFields: ["number", "customerName", "productName"], idPrefix: "or" },
);
export const ppicWorkOrders = createCollection<WorkOrder>(
  "erp-ppic-work-orders",
  () => take().ppic.workOrders,
  { searchFields: ["number", "subAssembly"], idPrefix: "wo" },
);
/** Riwayat revisi BOM & routing — append-only, revisi lama nonaktif tapi tetap tersimpan. */
export const ppicRevisions = createCollection<PpicRevision>(
  "erp-ppic-revisions",
  () => [],
  { searchFields: ["orderRequestId", "kind"], idPrefix: "rev" },
);

// Production
export const productionWorkOrders = createCollection<ProductionWorkOrder>(
  "erp-production-work-orders",
  () => take().production.workOrders,
  { searchFields: ["number", "subAssembly", "customerName"], idPrefix: "pwo" },
);
export const machineStates = createCollection<MachineStatus>(
  "erp-machine-states",
  () => take().production.machines,
  { searchFields: ["name"], idPrefix: "ms" },
);

// Bon pabrik (007/008): pengambilan bahan (PPIC→Warehouse) & simpan FG (Production→PPIC→Warehouse).
/**
 * Contoh bon pengambilan bahan yang benar-benar terhubung ke Work Order & BOM seed:
 * tiap WO yang sudah berjalan mendapat satu bon berisi komponen `buy` dari Order Request-nya.
 * Status disebar (menunggu gudang / disetujui / ditolak) supaya layar punya data untuk diuji.
 */
function seedBonPengambilan(): BonPengambilan[] {

  const { requests, workOrders } = take().ppic;
  const statuses: BonPengambilan["status"][] = ["approved", "submitted", "approved", "rejected", "submitted", "approved", "submitted", "approved"];
  const reasons = ["Stok fisik tidak sesuai permintaan", "Bon duplikat dengan pengambilan sebelumnya"];
  const candidates = workOrders.filter((w) => w.status !== "created").slice(0, 8);
  let rejected = 0;
  return candidates.flatMap((w, i) => {
    const request = requests.find((r) => r.id === w.orderRequestId);
    const buys = (request?.bom ?? []).filter((l) => l.type === "buy").slice(0, 4);
    if (!buys.length) return [];
    const at = new Date(Date.now() - (10 - i) * 86_400_000);
    const status = statuses[i % statuses.length]!;
    // Satu bon disetujui sebagian supaya layar punya contoh qty keluar < qty diminta.
    const partial = i === 2;
    const lines = buys.map((l, li) => {
      const qty = l.gross || l.qtyPer;
      if (status !== "approved") return { partCode: l.code, partName: l.name, qty };
      const issued = partial && li === 0 ? String(Math.max(0, Math.floor(Number(qty) / 2))) : qty;
      // 013: approvedQty sejajar dengan issuedQty (qty yang disetujui gudang).
      return { partCode: l.code, partName: l.name, qty, issuedQty: issued, approvedQty: issued };
    });
    const decidedAt = new Date(at.getTime() + 4 * 3_600_000).toISOString();
    return [
      {
        id: `bp-${i + 1}`,
        number: `BPB/${at.getFullYear()}/${String(at.getMonth() + 1).padStart(2, "0")}/${String(i + 1).padStart(4, "0")}`,
        woNumber: w.number,
        projectNumber: request?.soNumber ?? w.orderRequestId,
        branchId: "br-jkt",
        status,
        lines,
        requestedBy: "Lina Marlina",
        rejectedReason: status === "rejected" ? reasons[rejected++ % reasons.length] : undefined,
        issuedAt: status === "approved" ? decidedAt : undefined,
        issuedBy: status === "approved" ? "Agus Santoso" : undefined,
        // 013: keputusan gudang + bukti terima (bon approved punya penerima & alasan bila sebagian).
        approvedBy: status === "approved" || status === "rejected" ? "Agus Santoso" : undefined,
        approvedAt: status === "approved" || status === "rejected" ? decidedAt : undefined,
        partialReason: status === "approved" && partial ? "Stok rak terbatas" : undefined,
        receiverName: status === "approved" ? "Wawan Setiawan" : undefined,
        proof: status === "approved" ? [{ name: "bukti-terima.jpg", size: 204_800, type: "image/jpeg" }] : undefined,
        createdAt: at.toISOString(),
      },
    ];
  });
}

/** Contoh retur sisa bahan: satu sudah diterima gudang, satu masih menunggu. */
function seedMaterialReturns(bons: BonPengambilan[]): MaterialReturn[] {
  const approved = bons.filter((b) => b.status === "approved");
  return approved.slice(0, 2).map((b, i) => {
    const line = b.lines[0]!;
    const at = new Date(new Date(b.createdAt).getTime() + (i + 2) * 86_400_000);
    return {
      id: `mret-${i + 1}`,
      number: `RTR/${at.getFullYear()}/${String(at.getMonth() + 1).padStart(2, "0")}/${String(i + 1).padStart(4, "0")}`,
      bonId: b.id,
      bonNumber: b.number,
      woNumber: b.woNumber,
      projectNumber: b.projectNumber,
      branchId: b.branchId,
      status: i === 0 ? "received" : "submitted",
      lines: [{ partCode: line.partCode, partName: line.partName, qty: "1" }],
      note: "Sisa potong tidak terpakai",
      requestedBy: "Lina Marlina",
      receivedAt: i === 0 ? new Date(at.getTime() + 86_400_000).toISOString() : undefined,
      receivedBy: i === 0 ? "Agus Santoso" : undefined,
      createdAt: at.toISOString(),
    };
  });

}
function seedBonSimpan(): BonSimpan[] {
  return [
    {
      id: "bs-1", number: "BSB/2026/10/0001", woNumber: "WO-2610-004", projectNumber: "SO/2026/10/0014",
      branchId: "br-jkt", store: "fg", status: "submitted",
      lines: [{ partCode: "FG-0065", partName: "Belt Conveyor Unit 800 x 6 m", qty: "2", unitCost: "12500000" }],
      createdAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
    },
    {
      id: "bs-2", number: "BSB/2026/10/0002", woNumber: "WO-2610-001", projectNumber: "SO/2026/10/0012",
      branchId: "br-jkt", store: "wip", status: "approved",
      lines: [{ partCode: "FG-0067", partName: "Rangka Conveyor 6 m (sub-assy)", qty: "1", unitCost: "4200000" }],
      createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    },
  ];
}
export const bonPengambilan = createCollection<BonPengambilan>(
  "erp-bon-pengambilan",
  seedBonPengambilan,
  { searchFields: ["number", "woNumber", "projectNumber"], idPrefix: "bp" },
);
/**
 * Contoh retur reject ke vendor: dibuat dari Goods Receipt yang punya baris reject.
 * Satu masih draft (menunggu dikirim), satu sudah dikirim ke vendor.
 */
function seedVendorReturns(): VendorReturn[] {
  const receipts = take().purchase.receipts.filter((g) => g.lines.some((l) => Number(l.reject) > 0));
  const statuses: VendorReturn["status"][] = ["draft", "sent"];
  return receipts.slice(0, 2).map((g, i) => {
    const at = new Date(Date.now() - (6 - i * 3) * 86_400_000);
    const lines = g.lines
      .filter((l) => Number(l.reject) > 0)
      .map((l) => ({ partCode: l.partCode ?? l.partName, partName: l.partName, qtyRejected: l.reject, qty: l.reject }));
    return {
      id: `vret-${i + 1}`,
      number: `RRV/JKT/${at.getFullYear()}/${String(at.getMonth() + 1).padStart(2, "0")}/${String(i + 1).padStart(4, "0")}`,
      grId: g.id,
      grNumber: g.number,
      poNumber: g.poNumber,
      vendorName: g.vendorName,
      branchId: g.destinationBranchId ?? "br-jkt",
      status: statuses[i % statuses.length]!,
      lines,
      note: "Barang reject dikembalikan untuk diganti",
      createdBy: "Agus Santoso",
      createdAt: at.toISOString(),
      sentAt: statuses[i % statuses.length] === "sent" ? new Date(at.getTime() + 86_400_000).toISOString() : undefined,
      sentBy: statuses[i % statuses.length] === "sent" ? "Agus Santoso" : undefined,
    };
  });
}
export const vendorReturns = createCollection<VendorReturn>(
  "erp-vendor-returns",
  seedVendorReturns,
  { searchFields: ["number", "poNumber", "vendorName"], idPrefix: "vret" },
);export const materialReturns = createCollection<MaterialReturn>(
  "erp-material-returns",
  () => seedMaterialReturns(bonPengambilan.all()),
  { searchFields: ["number", "bonNumber", "woNumber"], idPrefix: "mret" },
);
export const bonSimpan = createCollection<BonSimpan>(
  "erp-bon-simpan",
  seedBonSimpan,
  { searchFields: ["number", "woNumber", "projectNumber"], idPrefix: "bs" },
);
export const taskMeta = createCollection<TaskMeta>(
  "erp-task-meta",
  () => [
    { id: "tm-1", taskId: "bp-1", assignee: "Agus Santoso", priority: "high", note: "Dibutuhkan lini perakitan pagi" },
    { id: "tm-2", taskId: "bp-2", priority: "urgent" },
  ],
  { searchFields: ["taskId", "assignee"], idPrefix: "tm" },
);

// Purchase
export const purchaseRequests = createCollection<PurchaseRequest>(
  "erp-purchase-requests",
  () => take().purchase.requests,
  { searchFields: ["number", "originLabel"], idPrefix: "pr" },
);
export const purchaseOrders = createCollection<PurchaseOrder>(
  // v2: PO membawa paymentTermDays (012). Nama koleksi berversi agar data demo lama di
  // localStorage tidak dimuat dengan bentuk yang sudah berubah.
  "erp-purchase-orders",
  () => take().purchase.orders,
  { searchFields: ["number", "vendorName"], idPrefix: "po" },
);
export const goodsReceipts = createCollection<GoodsReceipt>(
  "erp-goods-receipts",
  () => take().purchase.receipts,
  { searchFields: ["number", "poNumber", "vendorName"], idPrefix: "gr" },
);

// Terminal penawaran vendor (009)
export const quoteRounds = createCollection<QuoteRound>(
  "erp-quote-rounds",
  () => take().quote.rounds,
  { searchFields: ["requestId", "token"], idPrefix: "qr" },
);
export const quoteSubmissions = createCollection<QuoteSubmission>(
  "erp-quote-submissions",
  () => take().quote.submissions,
  { searchFields: ["vendorName", "requestId"], idPrefix: "qs" },
);
export const quoteConclusions = createCollection<QuoteConclusion>(
  "erp-quote-conclusions",
  () => take().quote.conclusions,
  { searchFields: ["requestId"], idPrefix: "qc" },
);

// Accounting
export const invoices = createCollection<Invoice>(
  "erp-invoices",
  () => take().accounting.invoices,
  { searchFields: ["number", "customerName", "soNumber"], idPrefix: "inv" },
);
export const payables = createCollection<Payable>(
  "erp-payables",
  () => take().accounting.payables,
  { searchFields: ["number", "vendorName", "poNumber"], idPrefix: "ap" },
);
export const reimbursements = createCollection<Reimbursement>(
  "erp-reimbursements",
  () => take().accounting.reimbursements,
  { searchFields: ["number", "employeeName", "category"], idPrefix: "rb" },
);

// Dashboard
export const notifications = createCollection<Notification>(
  "erp-notifications",
  () => take().dashboard.notifications,
  { searchFields: ["ref", "kind"], idPrefix: "n" },
);
export const approvals = createCollection<Approval>(
  "erp-approvals",
  () => take().dashboard.approvals,
  { searchFields: ["docNumber", "requester"], idPrefix: "a" },
);
export const auditTrail = createCollection<AuditEntry>("erp-audit", () => take().dashboard.audit, {
  searchFields: ["document", "actor", "action"],
  idPrefix: "au",
});

export type { Bundle };
