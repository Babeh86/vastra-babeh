/**
 * Pintu masuk mock. Hanya main.tsx yang memuatnya (dynamic import, saat
 * VITE_USE_MOCK=true). Modul baru: buat <modul>.mock.ts lalu daftarkan di sini.
 */
import { startMockServer } from "@ozwals/mock-server";
import { demoUsers } from "./users";
import { customerHandlers } from "./customers.mock";
import { mfgHandlers } from "./mfg.mock";
// new:module imports

export function startMocks(basePath: string) {
  return startMockServer({
    basePath,
    users: demoUsers,
    handlers: (base) => [
      ...customerHandlers(base),
      ...mfgHandlers(base),
      // new:module handlers
    ],
  });
}
