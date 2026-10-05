/**
 * Katalog izin `{domain}.{object}.{action}` untuk seluruh ERP (PRD §3). Dipakai editor
 * Role (GET /master/permissions) dan seed peran bawaan. Modul yang belum ada memakai
 * kodenya saat dibangun — kode di sini adalah kontraknya.
 */
const rw = (domain: string, objects: string[]) => objects.flatMap((o) => [`${domain}.${o}.read`, `${domain}.${o}.write`]);

export const MASTER_OBJECTS = ["part", "service", "customer", "supplier", "machine", "branch", "user", "role", "reference"];

export const PERMISSION_CATALOG: Record<string, string[]> = {
  dashboard: ["dashboard.read"],
  master: rw("master", MASTER_OBJECTS),
  settings: ["settings.config.manage"],
  sales: [...rw("sales", ["quotation", "order", "delivery", "return"]), "sales.quotation.approve"],
  purchase: [...rw("purchase", ["request", "order", "receipt"]), "purchase.order.approve"],
  engineering: [...rw("engineering", ["request", "estimate"]), "engineering.estimate.approve"],
  ppic: rw("ppic", ["order", "bom", "routing", "mrp", "schedule", "workorder", "control"]),
  production: rw("production", ["progress", "issue", "storage"]),
  warehouse: rw("warehouse", ["movement", "transfer", "opname", "receipt"]),
  inventory: ["inventory.stock.read"],
  accounting: [...rw("accounting", ["invoice", "payable", "payment", "reimbursement", "report"]), "reimbursement.claim.write"],
  // Modul manufaktur bawaan template — dipertahankan sampai diganti PPIC/Production (007/008).
  mfg: ["mfg.workorder.read", "mfg.operation.write", "mfg.quality.write"],
};

export const permissionGroups = () => Object.entries(PERMISSION_CATALOG).map(([domain, codes]) => ({ domain, codes }));

export const domainCodes = (domain: string, action?: "read" | "write") =>
  (PERMISSION_CATALOG[domain] ?? []).filter((c) => !action || c.endsWith(`.${action}`));

const masterRead = domainCodes("master", "read");
const common = [...masterRead, "dashboard.read", "reimbursement.claim.write", "inventory.stock.read"];

/** Peran bawaan (PRD §3). Kode eksplisit, bukan wildcard, supaya cocok dengan checkbox editor. */
export const BUILT_IN_ROLES: { code: string; name: string; permissions: string[] }[] = [
  { code: "superadmin", name: "Superadmin", permissions: ["*"] },
  { code: "sales", name: "Sales", permissions: [...common, ...domainCodes("sales").filter((c) => !c.endsWith(".approve"))] },
  { code: "salesmgr", name: "Sales Manager", permissions: [...common, ...domainCodes("sales")] },
  { code: "purchasing", name: "Purchasing", permissions: [...common, "master.part.write", "master.supplier.write", ...domainCodes("purchase").filter((c) => !c.endsWith(".approve"))] },
  { code: "purchmgr", name: "Purchasing Manager", permissions: [...common, "master.part.write", "master.supplier.write", ...domainCodes("purchase")] },
  { code: "engineering", name: "Engineering", permissions: [...common, ...domainCodes("engineering").filter((c) => !c.endsWith(".approve"))] },
  { code: "engmgr", name: "Engineering Manager", permissions: [...common, ...domainCodes("engineering")] },
  { code: "ppic", name: "PPIC", permissions: [...common, ...domainCodes("ppic"), ...domainCodes("warehouse", "read"), "mfg.workorder.read"] },
  { code: "production", name: "Production", permissions: [...common, ...domainCodes("production"), "ppic.workorder.read", "mfg.workorder.read", "mfg.operation.write", "mfg.quality.write"] },
  { code: "warehouse", name: "Warehouse", permissions: [...common, ...domainCodes("warehouse"), "purchase.receipt.read", "purchase.receipt.write", "sales.delivery.read", "sales.return.read"] },
  { code: "accounting", name: "Accounting", permissions: [...common, ...domainCodes("accounting"), "sales.order.read", "sales.delivery.read", "sales.return.read"] },
];
