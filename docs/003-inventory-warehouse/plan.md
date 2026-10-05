# Plan — 003 Inventory + Warehouse

Branch: `dev/003-inventory-warehouse`

## Pendekatan
Inti modul adalah satu file mock **`mocks/inventory/ledger.ts`**: menyimpan saldo + mutasi dan
satu fungsi `post(movements)` yang menegakkan semua aturan (stok minus, satu harga Inventory
perusahaan dengan rata-rata bergerak hanya saat barang masuk dari supplier di pusat, reject tanpa
nilai, pembelian hanya di Jakarta, update `Part.avgPrice`/`lastBuyPrice`, penomoran). Transfer, opname, barang
masuk/keluar manual, dan nanti modul lain hanya memanggil `post()` — aturan stok ditulis sekali.

UI dibagi dua feature sesuai menu:
- `features/inventory` — daftar & detail part (baca saja + tombol aksi).
- `features/warehouse` — mutasi manual, transfer, opname (tulis).

Pakai komponen yang sudah ada: `PageShell`, `DataTable`, `FormModal`, `PageLayout`,
`ActivityTrail` (riwayat), `PrintSheet` (cetak opname), `StatusBadge`, `Money`, `Qty`.
Baris dokumen (part + qty + harga) memakai satu komponen lokal kecil `PartLinesEditor`
(useFieldArray + `SearchableSelect` part), dipakai form mutasi dan form transfer.

Aritmatika Decimal di mock memakai `@ozwals/utils` (`sumDecimals`, `multiplyDecimal`,
`roundDecimal`) + satu fungsi baru `divideDecimal` (BigInt, dibulatkan 4 desimal) untuk
moving average.

## File yang disentuh

```
packages/utils/src/decimalMath.ts        + divideDecimal(a, b, places = 4)
apps/prototype/src/
  mocks/inventory/
    ledger.ts          saldo qty (koleksi `inv-balances`), mutasi (`inv-movements`), post(), helper baca
    seed.ts            saldo awal + riwayat 90 hari + transfer & opname contoh (deterministik)
    inventory.mock.ts  GET /inventory/items|items/{id}|summary|stock, GET/POST /warehouse/movements
    transfers.mock.ts  /warehouse/transfers + approve/receive/cancel
    opnames.mock.ts    /warehouse/opnames + counts/start/review/post/cancel
    index.ts
  mocks/master/references.mock.ts   + kategori "Produk Jadi"; parts.mock.ts + 5 part FG
  mocks/settings.mock.ts            + docType `stockMovement`
  features/settings/settings.api.ts + "stockMovement" di DOC_TYPES
  features/inventory/
    inventory.api.ts   tipe Balance, InventoryItem, Movement, Summary + query hooks
    pages/InventoryPage.tsx        P-02
    pages/InventoryItemPage.tsx    P-04 (saldo per cabang × store, riwayat, minta transfer)
  features/warehouse/
    warehouse.api.ts   Movement body, Transfer, Opname + hooks
    components/PartLinesEditor.tsx
    components/MovementFormModal.tsx   barang masuk / keluar
    components/TransferFormModal.tsx
    components/OpnamePrint.tsx         lembar hitung + berita acara (PrintSheet)
    pages/MovementsPage.tsx    P-02
    pages/TransfersPage.tsx    P-02 + detail modal (aksi approve/terima/batal)
    pages/OpnamesPage.tsx      P-02
    pages/OpnamePage.tsx       P-04 (lembar hitung, review, posting, cetak)
  locales/{en,id}/inventory.json, warehouse.json   (+ daftar di core/i18n.ts)
  app/navigation.tsx  grup "Gudang": Inventory, Barang masuk/keluar, Transfer, Stock opname
  app/router.tsx      5 route
```

## Langkah
1. `divideDecimal` + `ledger.ts` (post, saldo, avg) — inti; uji cepat lewat seed (saldo akhir
   harus = jumlah mutasi).
2. Seed: kategori & part FG, saldo awal, riwayat 90 hari, transfer & opname contoh.
3. Endpoint inventory + `inventory.api.ts`; halaman **Inventory** lalu **Detail part**.
4. Endpoint mutasi manual + `PartLinesEditor` + `MovementFormModal` + halaman **Barang masuk/keluar**.
5. Endpoint transfer + `TransferFormModal` + halaman **Transfer** (+ tombol Minta transfer dari detail part).
6. Endpoint opname + halaman **Opname** list & detail + cetak.
7. Nav, i18n en+id, `pnpm check`; cek UI dengan `admin`, `wh-jakarta`, `wh-surabaya`
   (transfer lintas cabang & 403); update docs; merge.

## Risiko
- Seed riwayat harus konsisten dengan saldo → seed **dibangun dengan memanggil `post()`**
  berurutan menurut tanggal, bukan menulis saldo langsung.
- Urutan inisialisasi koleksi (part harus ada sebelum ledger) → `mocks/inventory` diimpor
  setelah `mocks/master` di `mocks/index.ts`, seed ledger malas (dijalankan saat koleksi kosong).
- Reset demo: koleksi saldo & mutasi ikut `resetAllCollections` karena memakai `createCollection`.
