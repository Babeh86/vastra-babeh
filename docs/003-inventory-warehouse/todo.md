# Todo — 003 Inventory + Warehouse

## Inti
- [x] `divideDecimal` di `packages/utils`
- [x] `ledger.ts`: saldo qty per part × cabang × store, mutasi append-only, `post()` dengan aturan
      stok minus, satu harga Inventory (rata-rata bergerak hanya saat masuk berharga), reject tanpa nilai,
      barang dari supplier hanya di Jakarta, update `Part.avgPrice` & `lastBuyPrice`
- [x] Penomoran `stockMovement` di Settings + `issueNumber()` dipakai mock modul lain

## Seed
- [x] Kategori "Produk Jadi & Sub-assy" + 6 part FG/WIP (Jakarta)
- [x] Saldo awal + riwayat 90 hari via `postTo()`; ±20 baris di bawah minimum, beberapa nol
- [x] Transfer contoh (8 selesai, 1 In Transit, 1 Diminta) + opname contoh (Posted Surabaya, Counting Medan)

## Inventory
- [x] Endpoint items / item / summary / stock
- [x] Halaman Inventory: qty per cabang, harga Inventory, nilai, tab store, filter cabang & kategori, KPI klik, ekspor, Part baru (Superadmin → form Part)
- [x] Halaman detail part: saldo cabang × store, riwayat + filter, pertama masuk/terakhir keluar, Minta transfer

## Warehouse
- [x] Barang masuk/keluar: endpoint, `PartLinesEditor`, form (stok tersedia tampil untuk keluar), daftar mutasi
- [x] Transfer: endpoint + aksi approve/terima/batal (403 lintas cabang), form, tab masuk/keluar dengan angka
- [x] Opname: endpoint, daftar, lembar hitung (mode hitung buta), review selisih + peringatan, posting, cetak lembar & berita acara

## Penutup
- [x] Nav grup "Gudang" + route + i18n en/id
- [x] `pnpm check` lolos (10 warning tersisa dari modul `mfg` bawaan)
- [x] Cek: admin (Inventory, detail part — saldo = jumlah mutasi), wh-surabaya (terima transfer, 403 approve
      milik Jakarta, 422 supplier di cabang, 409 stok kurang), wh-jakarta (barang masuk supplier → harga
      Inventory bergeser tepat sesuai rumus, approve permintaan Medan), wh-medan (opname → ADJUST, cetak berita acara)
- [x] Update `docs/README.md`, merge `dev/003-inventory-warehouse` → `main`

## Catatan implementasi
- Kop surat & pratinjau cetak dibuat sekali di `features/settings/components/DocumentPrint.tsx`
  (dipakai lagi untuk quotation, surat jalan, PO, invoice).
- `GET /master/me` ditambahkan supaya UI tahu cabang user (default filter, kunci cabang di form).
- Di cabang selain pusat, form barang masuk tidak menawarkan "Supplier".
- Kalau data demo lama masih tersimpan, tekan **Reset data demo** di layar login agar part FG,
  saldo, dan riwayat terbentuk.
