import type { DemoUser } from "@ozwals/mock-server";

/** Samakan dengan core/demo-accounts.ts. Izin memakai format backend: {domain}.{object}.{action}. */
export const demoUsers: DemoUser[] = [
  { id: "u-admin", name: "Admin Demo", email: "admin@demo.id", password: "demo123", permissions: ["*"] },
  {
    id: "u-sales",
    name: "Sales Demo",
    email: "sales@demo.id",
    password: "demo123",
    permissions: ["sales.customer.read"],
  },
  {
    id: "u-operator",
    name: "Wawan (Operator)",
    email: "operator@demo.id",
    password: "demo123",
    permissions: ["mfg.workorder.read", "mfg.operation.write"],
  },
  {
    id: "u-qc",
    name: "Sinta (QC)",
    email: "qc@demo.id",
    password: "demo123",
    permissions: ["mfg.workorder.read", "mfg.quality.write"],
  },
];
