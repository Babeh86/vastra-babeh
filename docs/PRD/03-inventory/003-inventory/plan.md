# Plan — 003 Inventory

Status: **Selesai**

Branch: `dev/003-inventory-warehouse`

## Pendekatan
Inti modul adalah satu file mock **`mocks/inventory/ledger.ts`**: menyimpan saldo + mutasi dan
satu fungsi `post(movements)` yang menegakkan semua aturan (stok minus, satu harga Inventory
perusahaan dengan rata-rata bergerak hanya saat barang masuk dari supplier di pusat, reject tanpa
nilai, pembelian hanya di Jakarta, update `Part.avgPrice`/`lastBuyPrice`, penomoran). Warehouse
(mutasi manual, transfer, opname) dan nanti modul lain hanya memanggil `post()` — aturan stok
ditulis sekali.

`features/inventory` — daftar & detail part (baca saja + tombol aksi). Layar tulis ada di
[Warehouse](../../04-warehouse/003-warehouse/plan.md).

Pakai komponen yang sudah ada: `PageShell`, `DataTable`, `PageLayout`, `ActivityTrail`
(riwayat), `StatusBadge`, `Money`, `Qty`.

Aritmatika Decimal di mock memakai `@ozwals/utils` (`sumDecimals`, `multiplyDecimal`,
`roundDecimal`) + satu fungsi baru `divideDecimal` (BigInt, dibulatkan 4 desimal) untuk
moving average.

## File yang disentuh

```
packages/utils/src/decimalMath.ts        + divideDecimal(a, b, places = 4)
apps/prototype/src/
  mocks/inventory/
    ledger.ts          saldo qty (koleksi `inv-balances`), mutasi (`inv-movements`), post(), helper baca
    seed.ts            saldo awal + riwayat 90 hari (deterministik)
    inventory.mock.ts  GET /inventory/items|items/{id}|summary|stock
    index.ts
  mocks/master/references.mock.ts   + kategori "Produk Jadi"; parts.mock.ts + 5 part FG
  features/inventory/
    inventory.api.ts   tipe Balance, InventoryItem, Movement, Summary + query hooks
    pages/InventoryPage.tsx        P-02
    pages/InventoryItemPage.tsx    P-04 (saldo per cabang × store, riwayat, minta transfer)
  locales/{en,id}/inventory.json   (+ daftar di core/i18n.ts)
  app/navigation.tsx  grup "Gudang": Inventory
  app/router.tsx      2 route
```

## Langkah
1. `divideDecimal` + `ledger.ts` (post, saldo, avg) — inti; uji cepat lewat seed (saldo akhir
   harus = jumlah mutasi).
2. Seed: kategori & part FG, saldo awal, riwayat 90 hari.
3. Endpoint inventory + `inventory.api.ts`; halaman **Inventory** lalu **Detail part**.
4. Nav, i18n en+id, `pnpm check`; cek UI dengan `admin`; update docs; merge.

## Risiko
- Seed riwayat harus konsisten dengan saldo → seed **dibangun dengan memanggil `post()`**
  berurutan menurut tanggal, bukan menulis saldo langsung.
- Urutan inisialisasi koleksi (part harus ada sebelum ledger) → `mocks/inventory` diimpor
  setelah `mocks/master` di `mocks/index.ts`, seed ledger malas (dijalankan saat koleksi kosong).
- Reset demo: koleksi saldo & mutasi ikut `resetAllCollections` karena memakai `createCollection`.
