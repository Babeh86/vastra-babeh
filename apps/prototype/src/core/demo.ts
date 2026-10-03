import { appConfig } from "./config";

/** Kembalikan semua data contoh ke kondisi awal. Tidak berbuat apa-apa terhadap backend sungguhan. */
export async function resetDemo() {
  if (!appConfig.useMock) return;
  const { resetDemo: reset } = await import("@ozwals/mock-server");
  reset();
  window.location.assign("/login");
}
