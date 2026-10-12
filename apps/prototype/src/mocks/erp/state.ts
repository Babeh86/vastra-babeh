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

// Purchase
export const purchaseRequests = createCollection<PurchaseRequest>(
  "erp-purchase-requests",
  () => take().purchase.requests,
  { searchFields: ["number", "originLabel"], idPrefix: "pr" },
);
export const purchaseOrders = createCollection<PurchaseOrder>(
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
