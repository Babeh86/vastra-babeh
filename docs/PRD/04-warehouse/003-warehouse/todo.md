# Todo — 003 Warehouse

Status: **Draft**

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
