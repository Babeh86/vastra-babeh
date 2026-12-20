/**
 * Pembaca PDF penawaran vendor (009). Prototipe: hasil baca **disimulasikan deterministik** dari nama
 * file + item permintaan, supaya vendor cukup mengunggah PDF tanpa mengetik rincian harga.
 *
 * Kontraknya sengaja sederhana: beri nama file & baris permintaan, dapatkan rincian harga per item,
 * total, lead time, dan termin. Saat parser/OCR sungguhan tersedia, ganti isi fungsi ini saja —
 * bentuk hasilnya tidak berubah sehingga UI vendor & terminal Purchasing tidak perlu disentuh.
 *
 * Harga per item **diturunkan dari total** agar konsisten: total dibagi sebanding bobot harga wajar
 * tiap part, lalu total akhir = Σ(qty × harga item).
 */
import { parts } from "../master/parts.mock";
import type { PurchaseLine } from "@/features/purchase/purchase.api";

export type ParsedQuoteItem = {
  partCode: string;
  partName: string;
  uom: string;
  qty: string;
  unitPrice: string;
};

export type ParsedQuote = {
  items: ParsedQuoteItem[];
  total: string;
  leadTimeDays: number;
  paymentTermDays: number;
  /** Kepercayaan hasil baca 0–1 (ditampilkan sebagai peringatan bila rendah). */
  confidence: number;
  /** Catatan hasil baca yang perlu diperiksa manusia. */
  notes: string[];
};

/** Hash sederhana & deterministik dari sebuah string. */
function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 2_147_483_647;
  return h;
}

const money = (n: number) => String(Math.max(0, Math.round(n)));

/** Harga wajar per part: harga beli terakhir, atau rata-rata bila kosong. */
function basePriceOf(partCode: string): number {
  const part = parts.all().find((p) => p.code === partCode);
  if (!part) return 100_000;
  return Number(part.lastBuyPrice || part.avgPrice || "100000") || 100_000;
}

/**
 * Baca penawaran dari PDF: tentukan total, lalu pecah ke tiap item sebanding harga wajar part.
 * `fileName` mempengaruhi total & lead time supaya tiap vendor (file berbeda) menghasilkan angka
 * berbeda namun stabil untuk file yang sama.
 */
export function parseQuotePdf(fileName: string, lines: PurchaseLine[]): ParsedQuote {
  const seed = hash(fileName.toLowerCase());

  // Total terbaca: nilai wajar kebutuhan ± variasi vendor.
  const fair = lines.reduce((n, l) => n + Number(l.qty || 0) * basePriceOf(l.partCode), 0);
  const variance = 0.94 + ((seed % 21) / 100); // 0.94 – 1.14
  const total = Math.max(1_000, Math.round(fair * variance));

  // Bobot sebanding harga wajar, supaya item mahal tetap mahal.
  const weights = lines.map((l) => Number(l.qty || 0) * basePriceOf(l.partCode));
  const weightSum = weights.reduce((a, b) => a + b, 0) || 1;

  const items: ParsedQuoteItem[] = lines.map((l, i) => {
    const share = weights[i]! / weightSum;
    const lineTotal = total * share;
    const qty = Number(l.qty || 0) || 1;
    return {
      partCode: l.partCode,
      partName: l.partName,
      uom: l.uom,
      qty: l.qty,
      unitPrice: money(lineTotal / qty),
    };
  });

  // Total final = jumlah baris, agar konsisten dengan rincian yang ditampilkan.
  const finalTotal = items.reduce((n, l) => n + Number(l.qty) * Number(l.unitPrice), 0);

  const leadTimeDays = 3 + (seed % 21);
  const paymentTermDays = [14, 30, 45, 60][seed % 4]!;
  const confidence = 0.72 + ((seed % 24) / 100); // 0.72 – 0.95

  const notes = [
    seed % 3 === 0 ? "Sebagian baris tidak memiliki kode part yang jelas — diperiksa dari nama barang." : "",
    seed % 5 === 0 ? "Tanggal berlaku penawaran tidak terbaca." : "",
  ].filter(Boolean);

  return {
    items,
    total: money(items.reduce((n, l) => n + Number(l.qty) * Number(l.unitPrice), 0) || finalTotal),
    leadTimeDays,
    paymentTermDays,
    confidence: Math.round(confidence * 100) / 100,
    notes,
  };
}
