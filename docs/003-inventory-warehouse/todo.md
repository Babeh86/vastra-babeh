# Todo — 003 Inventory + Warehouse

## Inti
- [ ] `divideDecimal` di `packages/utils`
- [ ] `ledger.ts`: saldo qty per part × cabang × store, mutasi append-only, `post()` dengan aturan
      stok minus, satu harga Inventory (rata-rata bergerak hanya saat masuk dari supplier), reject tanpa nilai,
      barang dari supplier hanya di Jakarta, update `Part.avgPrice` & `lastBuyPrice`
- [ ] Penomoran `stockMovement` di Settings

## Seed
- [ ] Kategori "Produk Jadi" + 5 part FG/WIP (Jakarta)
- [ ] Saldo awal + riwayat 90 hari via `post()`; ±10 part di bawah minimum, beberapa nol
- [ ] Transfer contoh (selesai, In Transit, Requested) + opname contoh (Posted, Counting)

## Inventory
- [ ] Endpoint items / item / summary / stock
- [ ] Halaman Inventory: qty per cabang, harga Inventory, nilai, tab store, filter, KPI klik, ekspor, Part baru (Superadmin)
- [ ] Halaman detail part: saldo cabang × store, riwayat + filter, Minta transfer

## Warehouse
- [ ] Barang masuk/keluar: endpoint, `PartLinesEditor`, form, daftar mutasi
- [ ] Transfer: endpoint + aksi approve/terima/batal (403 lintas cabang), form, tab masuk/keluar
- [ ] Opname: endpoint, daftar, lembar hitung, review selisih + peringatan, posting, cetak lembar & berita acara

## Penutup
- [ ] Nav grup "Gudang" + route + i18n en/id
- [ ] `pnpm check` lolos
- [ ] Cek UI: admin, wh-jakarta, wh-surabaya
- [ ] Update `docs/README.md`, merge `dev/003-inventory-warehouse` → `main`
