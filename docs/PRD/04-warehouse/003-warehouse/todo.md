# Todo — 003 Warehouse

Status: **Selesai**

## Inti
- [x] Penomoran `stockMovement` di Settings

## Seed
- [x] Transfer contoh (8 selesai, 1 In Transit, 1 Diminta) + opname contoh (Posted Surabaya, Counting Medan)

## Warehouse
- [x] Barang masuk/keluar: endpoint, `PartLinesEditor`, form (stok tersedia tampil untuk keluar), daftar mutasi
- [x] Transfer: endpoint + aksi approve/terima/batal (403 lintas cabang), form, tab masuk/keluar dengan angka
- [x] Opname: endpoint, daftar, lembar hitung (mode hitung buta), review selisih + peringatan, posting, cetak lembar & berita acara

## Penutup
- [x] Nav grup "Gudang" + route + i18n en/id
- [x] `pnpm check` lolos
- [x] Cek: wh-surabaya (terima transfer, 403 approve milik Jakarta, 422 supplier di cabang),
      wh-jakarta (approve permintaan Medan), wh-medan (opname → ADJUST, cetak berita acara)
- [x] Update `docs/README.md`, merge `dev/003-inventory-warehouse` → `main`

## Catatan implementasi
- Kop surat & pratinjau cetak dibuat sekali di `features/settings/components/DocumentPrint.tsx`
  (dipakai lagi untuk quotation, surat jalan, PO, invoice).
- Di cabang selain pusat, form barang masuk tidak menawarkan "Supplier".

## Revisi dari keputusan 007–011 (GitHub epic #10, issues #15–#17) — Selesai
- [x] **Penerimaan PO di gudang cabang peminta** (#15) — `destinationBranchId` pada PO/GR, `POST /purchase/receipts`, hanya qty baik masuk stok (harga PO), reject tanpa nilai, 403/409 lintas cabang
- [x] **Layar tugas gudang** (#16) — `GET /warehouse/tasks` (picking SJ, goods receipt, bon pengambilan, bon simpan) + `WarehouseTasksPage` + menu
- [x] **Bon pengambilan & bon simpan FG per project** (#17) — setujui bon pengambilan → `PROD_ISSUE`; terima bon simpan → `PROD_RECEIPT` FG per project biaya aktual

> Catatan: baris lama "Di cabang selain pusat, form barang masuk tidak menawarkan Supplier" **tidak berlaku lagi** (revisi 009) — Supplier kini ditawarkan di semua cabang.
