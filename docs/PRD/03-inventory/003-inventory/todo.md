# Todo — 003 Inventory

Status: **Selesai**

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

## Revisi dari keputusan 007–011 (GitHub epic #10, issues #11–#14) — Selesai
- [x] **Harga Inventory dari pembelian di cabang mana pun** (#11) — hapus 422 `purchase_hq_only`; form barang masuk menawarkan Supplier di semua cabang
- [x] **Reservasi stok per project** (#12) — koleksi `inv-reservations`, endpoint reserve/release, `tersedia = qty − tercadang`, kolom & blok reservasi
- [x] **FG per project dengan biaya aktual** (#13) — koleksi `inv-fg-lots`, FG dinilai biaya produksi aktual (bukan avgPrice), blok "Barang jadi per project"
- [x] **Riwayat harga beli dari data nyata** (#14) — dari mutasi `PURCHASE_IN`; registry `setPurchaseMovementSource` (hindari impor melingkar); blok riwayat di detail Inventory
