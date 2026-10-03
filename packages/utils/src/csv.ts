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
