import { delay, http, passthrough, type RequestHandler } from "msw";
import { setupWorker } from "msw/browser";
import { authHandlers, setDemoUsers, type DemoUser } from "./auth";
import { resetAllCollections } from "./collection";

export interface StartMockServerOptions {
  /** Same as `VITE_API_BASE_URL`, e.g. `/api/v1`. */
  basePath: string;
  handlers: RequestHandler[] | ((basePath: string) => RequestHandler[]);
  users: DemoUser[];
  /** Simulated network latency in ms, `[min, max]`. Loading states must be seen in a demo. */
  latency?: [number, number];
}

/**
 * Boots MSW in the browser. Call before rendering; every `fetch` to
 * `basePath` is answered here, everything else passes through untouched.
 */
export async function startMockServer({
  basePath,
  handlers,
  users,
  latency = [250, 700],
}: StartMockServerOptions) {
  setDemoUsers(users);
  const domain = typeof handlers === "function" ? handlers(basePath) : handlers;

  const worker = setupWorker(
    // Runs first and falls through: latency for every API call.
    http.all(`${basePath}/*`, async () => {
      const [min, max] = latency;
      await delay(min + Math.random() * (max - min));
    }),
    ...authHandlers(basePath),
    ...domain,
    // An endpoint the prototype has not mocked yet should be loud, not a silent 404 from Vite.
    http.all(`${basePath}/*`, ({ request }) => {
      console.warn(`[mock-server] belum ada handler: ${request.method} ${new URL(request.url).pathname}`);
      return passthrough();
    }),
  );

  await worker.start({ onUnhandledRequest: "bypass", quiet: true });
  return worker;
}

/** Restore all seed data and sign out. Wire to a "Reset demo" button. */
export function resetDemo() {
  // Hapus semua data demo tersimpan (termasuk koleksi yang tidak lagi terdaftar setelah
  // perubahan nama), lalu bangun ulang dari seed. Reload berikutnya memakai seed bersih.
  try {
    for (const key of Object.keys(localStorage)) {
      // Penanda versi demo dipertahankan: datanya baru saja di-reset di bawah.
      if (key.startsWith("ozp-mock:") && key !== "ozp-mock:demo-version") localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
  resetAllCollections();
}
