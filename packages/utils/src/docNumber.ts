/**
 * Nomor dokumen dari pola di Settings → Penomoran.
 *
 * Pola ditulis apa adanya dengan token: `{PREFIX}` `{YYYY}` `{YY}` `{MM}` `{BRANCH}` `{SEQ:n}`
 * (n = lebar nol di depan, default 4). Contoh `{PREFIX}/{YYYY}/{MM}/{SEQ:4}` → `QT/2026/10/0007`.
 * `{PREFIX}` diisi dari `ctx.prefix` (kode jenis dokumen, mis. `QT`); pola lama yang menulis
 * prefiks secara literal tetap bekerja.
 *
 * Fungsi murni: dipakai UI untuk pratinjau dan "server" untuk menerbitkan nomor,
 * supaya keduanya tidak pernah berbeda pendapat.
 */
export type DocNumberContext = { seq: number; date?: Date; branch?: string; prefix?: string };

const TOKEN = /\{(PREFIX|YYYY|YY|MM|BRANCH|SEQ(?::(\d+))?)\}/g;

export function formatDocNumber(pattern: string, ctx: DocNumberContext): string {
  const date = ctx.date ?? new Date();
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return pattern.replace(TOKEN, (_m, token: string, width?: string) => {
    if (token === "PREFIX") return ctx.prefix ?? "";
    if (token === "YYYY") return yyyy;
    if (token === "YY") return yyyy.slice(-2);
    if (token === "MM") return mm;
    if (token === "BRANCH") return ctx.branch ?? "";
    return String(ctx.seq).padStart(Number(width ?? 4), "0");
  });
}

export type ResetPeriod = "none" | "month" | "year";

/** Kunci periode untuk reset urutan: berubah → urutan mulai dari 1 lagi. */
export function periodKey(period: ResetPeriod, date = new Date()): string {
  if (period === "none") return "";
  const y = String(date.getFullYear());
  return period === "year" ? y : `${y}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
