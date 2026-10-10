/**
 * Seed Dashboard (011): notifikasi, kotak approval, dan audit trail yang menunjuk dokumen nyata
 * dari modul lain (PO, WO, invoice, transfer, reimbursement, quotation).
 */
import { users } from "../master/users.mock";
import { deliveries, orders, quotations } from "../sales/state";
import { buildAccountingSeed, type ErpAccountingSeed } from "./accounting";
import { buildPpicSeed, type ErpPpicSeed } from "./ppic";
import { buildProductionSeed } from "./production";
import { buildPurchaseSeed, type ErpPurchaseSeed } from "./purchase";
import type { Approval, AuditEntry, Notification } from "@/features/dashboard/dashboard.api";

export type ErpDashboardSeed = {
  notifications: Notification[];
  approvals: Approval[];
  audit: AuditEntry[];
};

const iso = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
const userName = (id: string) => users.find(id)?.name ?? id;

export function buildDashboardSeed(
  ppic: ErpPpicSeed = buildPpicSeed(),
  purchase: ErpPurchaseSeed = buildPurchaseSeed(),
  accounting: ErpAccountingSeed = buildAccountingSeed(),
): ErpDashboardSeed {
  const production = buildProductionSeed(ppic);
  const notifications: Notification[] = [];
  const approvals: Approval[] = [];
  const audit: AuditEntry[] = [];
  let ni = 0;
  const push = (n: Omit<Notification, "id">) => notifications.push({ id: `n${++ni}`, ...n });

  // Approval: PO menunggu.
  for (const po of purchase.orders.filter((p) => p.status === "waiting_approval")) {
    push({
      kind: "approval",
      ref: po.number,
      at: iso(2),
      read: false,
      tone: "warning",
      href: "/purchase/orders",
    });
    approvals.push({
      id: `a-po-${po.id}`,
      kind: "purchase_order",
      docNumber: po.number,
      requester: userName("u-purchasing"),
      at: iso(2),
      amount: po.total,
      href: "/purchase/orders",
    });
  }
  // Approval: estimasi menunggu (dari price request).
  for (const pr of quotations.all().slice(0, 2)) {
    approvals.push({
      id: `a-qt-${pr.id}`,
      kind: "discount",
      docNumber: pr.number,
      requester: pr.salesName,
      at: iso(6),
      amount: pr.totals.total,
      href: "/sales/quotations",
    });
  }
  // Approval: reimbursement diajukan.
  for (const rb of accounting.reimbursements.filter((r) => r.status === "submitted")) {
    push({
      kind: "approval",
      ref: rb.number,
      at: iso(12),
      read: false,
      tone: "warning",
      href: "/accounting/reimbursements",
    });
    approvals.push({
      id: `a-rb-${rb.id}`,
      kind: "reimbursement",
      docNumber: rb.number,
      requester: rb.employeeName,
      at: rb.submittedAt,
      amount: rb.amount,
      href: "/accounting/reimbursements",
    });
  }
  // Stok minimum dari kekurangan MRP.
  for (const r of ppic.requests
    .flatMap((x) => x.bom)
    .filter((b) => Number(b.shortage) > 0)
    .slice(0, 4)) {
    push({
      kind: "stock_min",
      ref: `${r.code} ${r.name}`,
      at: iso(20),
      read: false,
      tone: "danger",
      href: "/inventory",
    });
  }
  // Jatuh tempo AR.
  for (const inv of accounting.invoices
    .filter((i) => i.status === "overdue" || i.status === "sent")
    .slice(0, 3)) {
    push({
      kind: "due_soon",
      ref: inv.number,
      at: iso(24),
      read: false,
      tone: "warning",
      href: "/accounting/invoices",
    });
  }
  // Mesin berhenti.
  for (const m of production.machines.filter((m) => m.state === "down")) {
    push({
      kind: "machine_down",
      ref: m.name,
      at: m.since ?? iso(30),
      read: false,
      tone: "danger",
      href: "/production/machines",
    });
  }
  // Transfer berjalan.
  push({
    kind: "transfer",
    ref: "TRF/SBY/2026/0031",
    at: iso(32),
    read: true,
    tone: "info",
    href: "/warehouse/transfers",
  });
  // PO terlambat.
  for (const po of purchase.orders
    .filter((p) => p.status === "sent" || p.status === "partial")
    .slice(0, 2)) {
    push({
      kind: "po_late",
      ref: po.number,
      at: iso(40),
      read: true,
      tone: "warning",
      href: "/purchase/orders",
    });
  }

  // Audit trail: campuran aksi nyata lintas modul.
  let ai = 0;
  const auditPush = (e: Omit<AuditEntry, "id">) => audit.push({ id: `au${++ai}`, ...e });
  for (const po of purchase.orders.slice(0, 3)) {
    auditPush({
      at: iso(2 + ai),
      actor: userName("u-purchmgr"),
      action: "approve",
      document: po.number,
      from: "Waiting approval",
      to: "Approved",
    });
  }
  for (const w of production.workOrders.slice(0, 3)) {
    auditPush({
      at: iso(4 + ai),
      actor: userName("u-production"),
      action: "start",
      document: `${w.number} · ${w.operations[0]?.name ?? ""}`,
      from: "Pending",
      to: "Running",
    });
  }
  for (const inv of accounting.invoices.slice(0, 2)) {
    auditPush({
      at: iso(8 + ai),
      actor: userName("u-accounting"),
      action: "create",
      document: inv.number,
      to: "Draft",
    });
  }
  for (const so of orders.all().slice(0, 2)) {
    auditPush({
      at: iso(10 + ai),
      actor: userName(so.salesId),
      action: "submit",
      document: so.number,
      from: "Open",
      to: so.status,
    });
  }
  for (const d of deliveries.all().slice(0, 1)) {
    auditPush({
      at: iso(14 + ai),
      actor: userName("u-wh-jakarta"),
      action: "create",
      document: d.number,
      to: d.status,
    });
  }

  return { notifications, approvals, audit };
}
