# Todo â€” 012 Penerimaan Barang (Gudang)

- [x] Mock: `POST /purchase/receipts` hanya mencatat GR `pending` (tanpa stok, PO tetap)
- [x] Mock: `GET /purchase/orders` dibatasi ke cabang gudang (`purchase.order.approve` tidak dibatasi)
- [x] Izin `warehouse.receipt.write` untuk Warehouse
- [x] Menu "Penerimaan barang" di grup Gudang, route `/warehouse/receipts`
- [x] Halaman PO terbuka + tab Penerimaan (`WarehouseReceiptsPage`)
- [x] Dialog catat GR (`features/warehouse/components/GoodsReceiptDialog.tsx`), dipindah dari Pembelian
- [x] Hapus tombol Terima dari halaman PO Pembelian
- [x] Kunci i18n en + id
- [x] `pnpm check` lolos
- [x] Verifikasi di browser sebagai peran Warehouse cabang (Chrome + API: PO cabang tampil, GR tersimpan `pending`, 403 untuk cabang lain)
