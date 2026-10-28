# Todo â€” 012 Persetujuan Penerimaan (Purchasing)

- [x] Izin `purchase.receipt.approve` (Purchasing, Purchasing Manager); Purchasing tidak punya `purchase.order.approve`
- [x] Mock: `POST /purchase/receipts/{id}/approve` â€” validasi dulu, lalu mutasi stok, status PO, draft AP
- [x] Mock: `POST /purchase/receipts/{id}/request-replacement` â€” stok & PO tidak berubah, validasi 422
- [x] Mock: `GET /purchase/receipts` mendukung filter status & cabang
- [x] Seed GR memakai bentuk baru (`approved`), PO membawa `paymentTermDays`
- [x] Halaman "Persetujuan penerimaan" (`GoodsReceiptsPage`) dengan aksi setujui / minta ganti
- [x] Dialog minta ganti (`ReplacementDialog`) dengan validasi & `fieldErrors`
- [x] Hapus tombol Terima dari PO (dipindah ke Gudang)
- [x] Kunci i18n en + id
- [x] `pnpm check` lolos
- [x] Verifikasi di browser: approve â†’ stok bertambah (+29) & AP awaiting_invoice; minta ganti â†’ PO tetap Partial
- [x] Verifikasi 403 untuk Warehouse yang mencoba approve
- [x] Verifikasi validasi 422 minta ganti tanpa tindakan/jatuh tempo/alasan
