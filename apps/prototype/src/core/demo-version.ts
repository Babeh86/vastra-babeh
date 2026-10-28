/**
 * Versi bentuk data demo. Naikkan saat bentuk seed/collection berubah agar browser yang
 * masih menyimpan data demo lama membersihkan diri sendiri sebelum mock dimuat.
 *
 * HARUS dipanggil sebelum `import("./mocks")`: koleksi mock membaca localStorage saat
 * modulnya dievaluasi, jadi pembersihan setelah itu sudah terlambat.
 */
export const DEMO_VERSION = "012-gr-ap-invoice-v2";

const VERSION_KEY = "ozp-mock:demo-version";
const PREFIX = "ozp-mock:";

export function ensureDemoVersion() {
  try {
    if (localStorage.getItem(VERSION_KEY) === DEMO_VERSION) return false;
    for (const key of Object.keys(localStorage)) {
      // Sesi login ikut dihapus: token mock hanya hidup di memori, jadi sesi lama
      // memang sudah tidak sah setelah reload.
      if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    }
    localStorage.setItem(VERSION_KEY, DEMO_VERSION);
    return true;
  } catch {
    return false;
  }
}