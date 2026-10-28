# Todo — 009 Purchase · Rilis Siklus PO

## Model & backend
- [x] `PurchaseOrder`: `vendor` (alamat/kontak/termin), `dueDate`, `sentAt/sentBy`, `closedAt/closedBy/closeReason`
- [x] Seed PO: data vendor disalin dari master + `dueDate`
- [x] Buat PO dari terminal: salin data vendor dari master Supplier
- [x] PO dari quotation (`link.ts`) ikut menyalin data vendor
- [x] `POST /purchase/orders/{id}/send` → `sent` + jejak; 409 bila sudah dikirim
- [x] `POST /purchase/orders/{id}/close` → `closed`; wajib alasan bila belum diterima penuh
- [x] Draft AP otomatis saat PO ditutup (idempotent per PO, nilai = qty diterima × harga)
- [x] `purchase.api.ts`: tipe + `sendPurchaseOrder`, `closePurchaseOrder`, hooks

## UI
- [x] `PurchaseOrderPrint` (kop, vendor, tujuan, item, total, termin & jatuh tempo, TTD)
- [x] Detail PO: info vendor & termin, ringkasan diterima/sisa, tombol Setujui / Kirim / Tutup / Cetak
- [x] Dialog tutup PO dengan alasan (wajib bila belum penuh)
- [x] Daftar PO: baris & kartu bisa diklik

## Penutup
- [x] i18n en + id
- [x] `pnpm check` lolos
- [x] E2E: kirim → `sent` + jejak; kirim ulang 409
- [x] E2E: tutup tanpa penerimaan penuh tanpa alasan → 422; dengan alasan → `closed` + AP draft
- [x] E2E: cetak surat PO tampil
