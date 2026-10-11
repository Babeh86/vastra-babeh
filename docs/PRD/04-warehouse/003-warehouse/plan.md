# Plan — 003 Warehouse

Status: **Selesai**

Branch: `dev/003-inventory-warehouse`

## Pendekatan
`features/warehouse` — mutasi manual, transfer, opname (tulis). Semua aksi memanggil `post()`
di `mocks/inventory/ledger.ts` ([Inventory](../../03-inventory/003-inventory/plan.md)), jadi
aturan stok tidak ditulis ulang di sini.

Pakai komponen yang sudah ada: `PageShell`, `DataTable`, `FormModal`, `PageLayout`,
`PrintSheet` (cetak opname), `StatusBadge`, `Money`, `Qty`.
Baris dokumen (part + qty + harga) memakai satu komponen lokal kecil `PartLinesEditor`
(useFieldArray + `SearchableSelect` part), dipakai form mutasi dan form transfer.

## File yang disentuh

```
apps/prototype/src/
  mocks/inventory/
    inventory.mock.ts  + GET/POST /warehouse/movements
    transfers.mock.ts  /warehouse/transfers + approve/receive/cancel
    opnames.mock.ts    /warehouse/opnames + counts/start/review/post/cancel
    seed.ts            + transfer & opname contoh
  mocks/settings.mock.ts            + docType `stockMovement`
  features/settings/settings.api.ts + "stockMovement" di DOC_TYPES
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
  locales/{en,id}/warehouse.json   (+ daftar di core/i18n.ts)
  app/navigation.tsx  grup "Gudang": Barang masuk/keluar, Transfer, Stock opname
  app/router.tsx      3 route
```

## Langkah
1. Endpoint mutasi manual + `PartLinesEditor` + `MovementFormModal` + halaman **Barang masuk/keluar**.
2. Endpoint transfer + `TransferFormModal` + halaman **Transfer** (+ tombol Minta transfer dari detail part).
3. Endpoint opname + halaman **Opname** list & detail + cetak.
4. Seed transfer & opname contoh.
5. Nav, i18n en+id, `pnpm check`; cek UI dengan `wh-jakarta`, `wh-surabaya`
   (transfer lintas cabang & 403); update docs; merge.

## Risiko
- Transfer & opname menulis mutasi di dua sisi/waktu → selalu lewat `post()` supaya saldo dan
  riwayat tidak pernah selisih.
