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
import type { MachineLoad, OrderRequest, WorkOrder } from "@/features/ppic/ppic.api";

/** Baris bon (pengambilan / simpan FG). `approvedQty` hanya terisi setelah gudang menyetujui/disetujui sebagian. */
export type BonLine = { partCode: string; partName: string; qty: string; approvedQty?: string; unitCost?: string };
export type BonProof = { name: string; size: number; type: string };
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
  /** 013: keputusan gudang (boleh sebagian) + bukti terima. */
  approvedBy?: string;
  approvedAt?: string;
  partialReason?: string;
  receiverName?: string;
  proof?: BonProof[];
  note?: string;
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
  const production = buildProductionSeed(ppic);
  const accounting = buildAccountingSeed(purchase);
  const dashboard = buildDashboardSeed(ppic, purchase, accounting);
  return (seeded = { ppic, production, purchase, accounting, dashboard });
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
export const machineLoad = createCollection<MachineLoad & { id: string }>(
  "erp-machine-load",
  () => take().ppic.machineLoad.map((m) => ({ ...m })),
  { idPrefix: "ml" },
);
void machineLoad;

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
function seedBonPengambilan(): BonPengambilan[] {
  const mk = (i: number, partCode: string, partName: string, qty: string): BonLine => ({ partCode, partName, qty });
  return [
    {
      id: "bp-1", number: "BPB/2026/10/0001", woNumber: "WO-2610-001", projectNumber: "SO/2026/10/0012",
      branchId: "br-jkt", status: "submitted", requestedBy: "Lina Marlina",
      lines: [mk(0, "BEA-0001", "Bearing UCP 205", "5"), mk(1, "BEA-0002", "Bearing UCF 206", "5")],
      createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    },
    {
      id: "bp-2", number: "BPB/2026/10/0002", woNumber: "WO-2610-003", projectNumber: "SO/2026/10/0011",
      branchId: "br-jkt", status: "submitted", requestedBy: "Lina Marlina",
      lines: [mk(0, "BEA-0005", "Pillow Block UCP 208", "5")],
      createdAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
    },
  ];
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
