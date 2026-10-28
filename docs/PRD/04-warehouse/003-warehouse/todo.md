# Todo — 003 Warehouse · Rilis Retur Reject ke Vendor

## Model & backend
- [x] Tipe `VendorReturn` + koleksi `vendorReturns` (status draft/sent)
- [x] `rejectReturn` di `DOC_PREFIX` + `DOC_PATTERNS` Settings (pola `RRV/{BRANCH}/{YYYY}/{MM}/{SEQ:4}`)
- [x] Seed 2 contoh: satu draft, satu sudah dikirim (dari GR seed yang punya reject)
- [x] `GET /warehouse/vendor-returns?status=&q=`
- [x] `GET /warehouse/vendor-returns/{id}`
- [x] `POST /warehouse/vendor-returns` (dari `grId`, validasi qty ≤ sisa reject) → draft
- [x] `PUT /warehouse/vendor-returns/{id}` (draft saja) → 409 bila sudah dikirim
- [x] `POST /warehouse/vendor-returns/{id}/send` → stok reject berkurang (`MANUAL_OUT`, store reject)
- [x] `DELETE /warehouse/vendor-returns/{id}` (draft saja)
- [x] Tugas `vendor_return` di `/warehouse/tasks` untuk retur draft

## UI
- [x] `VendorReturnsPage` — daftar + tab Semua/Draft/Dikirim + pencarian
- [x] `VendorReturnPage` — detail: baris material, vendor/PO/GR, riwayat, tombol Kirim/Hapus/Cetak
- [x] `VendorReturnPrint` — surat pengantar ke vendor (PrintPreview)
- [x] Tombol "Retur ke vendor" di daftar Goods Receipt (hanya GR dengan reject)
- [x] Rute `/warehouse/returns` & `/warehouse/returns/:id` + menu navigasi

## Penutup
- [x] i18n en + id
- [x] `pnpm check` lolos
- [x] E2E: buat retur dari GR → draft, qty = sisa reject
- [x] E2E: kirim → stok reject berkurang sesuai qty
- [x] E2E: kirim ulang / hapus setelah dikirim → 409
