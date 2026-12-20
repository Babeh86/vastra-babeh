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
  settings: ["settings.config.manage", "settings.overhead.manage"],
  sales: [...rw("sales", ["quotation", "order", "delivery", "return"]), "sales.quotation.approve"],
  purchase: [...rw("purchase", ["request", "order", "receipt"]), "purchase.order.approve", "purchase.receipt.approve"],
  engineering: [...rw("engineering", ["request", "estimate"]), "engineering.estimate.approve"],
  ppic: [...rw("ppic", ["order", "bom", "routing", "mrp", "schedule", "workorder", "control"]), "ppic.calendar.manage"],
  production: rw("production", ["progress", "issue", "storage"]),
  warehouse: rw("warehouse", ["movement", "transfer", "opname", "receipt"]),
  inventory: ["inventory.stock.read"],
  accounting: [...rw("accounting", ["invoice", "payable", "payment", "reimbursement", "report"]), "accounting.invoice.read_all", "reimbursement.claim.write"],
  // Nilai uang (harga, HPP, omzet). PPIC & Production tidak memegangnya (PRD 008).
  finance: ["finance.value.read"],
};

export const permissionGroups = () => Object.entries(PERMISSION_CATALOG).map(([domain, codes]) => ({ domain, codes }));

export const domainCodes = (domain: string, action?: "read" | "write") =>
  (PERMISSION_CATALOG[domain] ?? []).filter((c) => !action || c.endsWith(`.${action}`));

const masterRead = domainCodes("master", "read");
const common = [...masterRead, "dashboard.read", "reimbursement.claim.write", "inventory.stock.read"];

/** Peran bawaan (PRD §3). Kode eksplisit, bukan wildcard, supaya cocok dengan checkbox editor. */
export const BUILT_IN_ROLES: { code: string; name: string; permissions: string[] }[] = [
  { code: "superadmin", name: "Superadmin", permissions: ["*"] },
  { code: "sales", name: "Sales", permissions: [...common, "finance.value.read", ...domainCodes("sales").filter((c) => !c.endsWith(".approve"))] },
  { code: "salesmgr", name: "Sales Manager", permissions: [...common, "finance.value.read", ...domainCodes("sales")] },
  // Purchasing menyetujui GR (012) tetapi tidak menyetujui PO (purchase.order.approve hanya Manager).
  { code: "purchasing", name: "Purchasing", permissions: [...common, "finance.value.read", "master.part.write", "master.supplier.write", ...domainCodes("purchase").filter((c) => c !== "purchase.order.approve")] },
  { code: "purchmgr", name: "Purchasing Manager", permissions: [...common, "finance.value.read", "master.part.write", "master.supplier.write", ...domainCodes("purchase")] },
  { code: "engineering", name: "Engineering", permissions: [...common, "finance.value.read", ...domainCodes("engineering").filter((c) => !c.endsWith(".approve"))] },
  { code: "engmgr", name: "Engineering Manager", permissions: [...common, "finance.value.read", ...domainCodes("engineering")] },
  // PPIC & Production: tanpa `finance.value.read` — nilai uang disembunyikan di lantai pabrik.
  // PPIC juga mengisi overhead pabrik (`settings.overhead.manage`, PRD §4.2/008).
  { code: "ppic", name: "PPIC", permissions: [...common, "settings.overhead.manage", ...domainCodes("ppic"), ...domainCodes("warehouse", "read"), ...domainCodes("inventory"), ...domainCodes("purchase", "read"), "production.progress.read"] },
  { code: "production", name: "Production", permissions: [...common, ...domainCodes("production"), "ppic.workorder.read"] },
  // Warehouse mencatat GR (warehouse.receipt.write), melihat PO terkirim ke cabangnya (purchase.order.read),
  // dan (013/WIP) boleh membaca sales order + menulis delivery (picking) di cabangnya.
  { code: "warehouse", name: "Warehouse", permissions: [...common, "finance.value.read", ...domainCodes("warehouse"), "purchase.order.read", "purchase.receipt.read", "sales.order.read", "sales.delivery.read", "sales.delivery.write", "sales.return.read"] },
  // Accounting per cabang: AR cabangnya + AP (AP dikelola pusat, tapi perannya sama).
  { code: "accounting", name: "Accounting", permissions: [...common, "finance.value.read", ...domainCodes("accounting").filter((c) => c !== "accounting.invoice.read_all"), "sales.order.read", "sales.delivery.read", "sales.return.read"] },
  // Accounting pusat (Jakarta): = Accounting cabang + AR semua cabang + AP seluruh perusahaan.
  { code: "accounting_center", name: "Accounting Pusat", permissions: [...common, "finance.value.read", ...domainCodes("accounting"), "sales.order.read", "sales.delivery.read", "sales.return.read"] },
];

/**
 * Atasan reimbursement per peran (PRD 002 keputusan 010). Manager modul menyetujui anak buahnya;
 * peran tanpa manager (Sales, Warehouse, Accounting, …) disetujui Superadmin.
 */
export const REIMBURSEMENT_APPROVER: Record<string, string> = {
  sales: "salesmgr",
  salesmgr: "superadmin",
  purchasing: "purchmgr",
  purchmgr: "superadmin",
  engineering: "engmgr",
  engmgr: "superadmin",
  ppic: "superadmin",
  production: "superadmin",
  warehouse: "superadmin",
  accounting: "superadmin",
  superadmin: "superadmin",
};

/** Peran yang menyetujui reimbursement untuk peran tertentu (default: superadmin). */
export const approverFor = (roleCode: string): string => REIMBURSEMENT_APPROVER[roleCode] ?? "superadmin";
