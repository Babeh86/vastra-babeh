# Todo — 003 Inventory

Status: **Draft**

## Inti
- [x] `divideDecimal` di `packages/utils`
- [x] `ledger.ts`: saldo qty per part × cabang × store, mutasi append-only, `post()` dengan aturan
      stok minus, satu harga Inventory (rata-rata bergerak hanya saat masuk berharga), reject tanpa nilai,
      barang dari supplier hanya di Jakarta, update `Part.avgPrice` & `lastBuyPrice`
- [x] `issueNumber()` dipakai mock modul lain

## Seed
- [x] Kategori "Produk Jadi & Sub-assy" + 6 part FG/WIP (Jakarta)
- [x] Saldo awal + riwayat 90 hari via `postTo()`; ±20 baris di bawah minimum, beberapa nol

## Inventory
- [x] Endpoint items / item / summary / stock
- [x] Halaman Inventory: qty per cabang, harga Inventory, nilai, tab store, filter cabang & kategori, KPI klik, ekspor, Part baru (Superadmin → form Part)
- [x] Halaman detail part: saldo cabang × store, riwayat + filter, pertama masuk/terakhir keluar, Minta transfer

## Penutup
- [x] Nav grup "Gudang" + route + i18n en/id
- [x] `pnpm check` lolos (10 warning tersisa dari modul `mfg` bawaan)
- [x] Cek: admin (Inventory, detail part — saldo = jumlah mutasi), wh-jakarta (barang masuk supplier → harga
      Inventory bergeser tepat sesuai rumus), 409 stok kurang
- [x] Update `docs/README.md`, merge `dev/003-inventory-warehouse` → `main`

## Catatan implementasi
- `GET /master/me` ditambahkan supaya UI tahu cabang user (default filter, kunci cabang di form).
- Kalau data demo lama masih tersimpan, tekan **Reset data demo** di layar login agar part FG,
  saldo, dan riwayat terbentuk.
