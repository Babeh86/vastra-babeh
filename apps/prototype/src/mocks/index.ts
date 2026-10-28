/**
 * Pintu masuk mock. Hanya main.tsx yang memuatnya (dynamic import, saat
 * VITE_USE_MOCK=true). Modul baru: buat <modul>.mock.ts lalu daftarkan di sini.
 */
import { startMockServer } from "@ozwals/mock-server";
import { demoUsers } from "./users";
import { masterHandlers } from "./master";
import { settingsHandlers } from "./settings.mock";
import { warehouseHandlers } from "./inventory";
import { warehouseTaskHandlers } from "./warehouse-bon.mock";
import { vendorReturnHandlers } from "./vendor-return.mock";
import { salesHandlers } from "./sales";
import { ppicHandlers } from "./ppic.mock";
import { productionHandlers } from "./production.mock";
import { purchaseHandlers } from "./purchase.mock";
import { accountingHandlers } from "./accounting.mock";
import { dashboardHandlers } from "./dashboard.mock";
// new:module imports

export function startMocks(basePath: string) {
  return startMockServer({
    basePath,
    users: demoUsers,
    handlers: (base) => [
      ...masterHandlers(base),
      ...settingsHandlers(base),
      ...warehouseHandlers(base),
      ...warehouseTaskHandlers(base),
      ...vendorReturnHandlers(base),
      ...salesHandlers(base),
      ...ppicHandlers(base),
      ...productionHandlers(base),
      ...purchaseHandlers(base),
      ...accountingHandlers(base),
      ...dashboardHandlers(base),
      // new:module handlers
    ],
  });
}
