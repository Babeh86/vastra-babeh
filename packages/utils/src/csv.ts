/**
 * Berkas CSV dari baris yang sudah ada di layar.
 *
 * Nilai ditulis **apa adanya** — string desimal dari server, bukan angka
 * terformat — supaya spreadsheet membaca angka yang sama persis dengan buku
 *, tanpa pemisah ribuan lokal yang berubah arti di mesin lain. BOM
 * di depan supaya Excel membaca UTF-8 (nama pelanggan beraksen, "−").
 */
export type CsvCell = string | number | null | undefined;

function escape(cell: CsvCell): string {
  const text = cell === null || cell === undefined ? "" : String(cell);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvCell[][]): string {
  return [header, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
}

/** Mengunduh CSV di peramban. Nama berkas tanpa ekstensi. */
export function downloadCsv(name: string, header: string[], rows: CsvCell[][]): void {
  const blob = new Blob(["﻿", toCsv(header, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Membaca CSV sederhana (koma, kutip ganda, BOM) menjadi kolom + baris objek.
 * Cukup untuk impor master data; bukan parser lengkap RFC 4180 untuk semua kasus.
 */
export function parseCsv(text: string): { columns: string[]; rows: Record<string, string>[] } {
  const src = text.replace(/^﻿/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    records.push(row);
  }
  const [header = [], ...body] = records.filter((r) => r.some((c) => c.trim() !== ""));
  const columns = header.map((h) => h.trim());
  const rows = body.map((r) => Object.fromEntries(columns.map((c, i) => [c, (r[i] ?? "").trim()])));
  return { columns, rows };
}
