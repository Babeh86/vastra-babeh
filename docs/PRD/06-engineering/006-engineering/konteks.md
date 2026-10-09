# Konteks — 006 Engineering

Status: **Draft**

## Latar belakang
Jalur Engineering di [PRD §4.6](../../../PRD.md): pekerjaan custom (fabrikasi) yang harganya tidak
ada di master, diestimasi lebih dulu oleh Engineering sebagai **HPP** (direct + indirect cost),
disetujui Engineering Manager, lalu diteruskan Sales menjadi quotation.

## Kondisi sekarang (setelah 005)
- **Permintaan estimasi (price request)** sudah dibuat di 004: Sales mengisi judul, qty, material,
  file, lalu statusnya `estimation_on_process → estimated → quoted`. Field `estimate` saat ini hanya
  `{ unitPrice, leadTimeDays, note, by, at }` yang **di-seed manual** — belum ada layar tempat
  Engineering menghitungnya.
- **Proceed to Quotation** (004) memakai `estimate.unitPrice` sebagai harga per unit item engineering;
  quotation Won → SO "Di PPIC" (005). Jadi 006 cukup mengisi `estimate` lewat perhitungan nyata +
  approval, tanpa mengubah hilir.
- Tersedia: `computeQuotation` (pola fungsi hitung bersama), harga Inventory & stok per cabang
  (`useSellableStock`, `GET /inventory/stock`), Settings Engineering (default % overhead, admin,
  depresiasi, safety, maintenance), izin `engineering.request|estimate.read|write` +
  `engineering.estimate.approve`, akun `engineering@` & `engmgr@` (Jakarta).
- Komponen: `LineItemsGrid` (edit), `TotalsPanel`, `WorkflowStepper`, `ActivityTrail`, `FieldGroup`,
  pratinjau file gambar (pola AttachmentField / PriceRequest 004).

## Batasan
- Engineering & PPIC hanya di pusat (Jakarta) — satu tim, tanpa cakupan cabang untuk estimasi.
- PPIC (007) belum ada: "Done/diteruskan ke PPIC" diwakili status price request `quoted` + SO "Di PPIC"
  yang sudah ada; BOQ disiapkan sebagai data untuk 007, belum ada layar PPIC.
- Material estimasi memakai harga Inventory (harga perusahaan), bukan menggerakkan stok.
- Library estimasi, ECN, dan DrawingViewer revisi = di luar cakupan (lihat spec).
