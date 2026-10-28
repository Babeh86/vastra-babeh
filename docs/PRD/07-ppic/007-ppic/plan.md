# Plan — 007 PPIC · Rilis Bon Pengambilan

Status: **Disetujui** · Rujukan: [spec.md](spec.md)

## Keputusan teknis
- **Qty dikeluarkan disimpan per baris** (`issuedQty`) di `BonPengambilan`, bukan dihitung ulang —
  supaya riwayat tetap benar walau stok berubah kemudian.
- **Retur** memakai koleksi baru `materialReturns` (bukan Bon Simpan) karena arahnya produksi → gudang
  dan tidak terkait FG.
- Stok masuk retur memakai `post({ type: "MANUAL_IN", store: "stock", counterparty: production })`
  agar harga Inventory tidak berubah (bukan pembelian).
- Persetujuan sebagian **tidak menambah status baru**: `approved` + `issuedQty` per baris.

## File yang disentuh

| File | Perubahan |
|---|---|
| `apps/prototype/src/features/ppic/ppic.api.ts` | `PpicBon.issuedQty/issuedAt/issuedBy/rejectedReason/cancel`; tipe `MaterialReturn`; `getBon`, `cancelBon`, `createReturn`, `receiveReturn`, `cancelReturn` + hooks |
| `apps/prototype/src/features/ppic/pages/PpicBonPage.tsx` *(baru)* | Halaman detail bon + aksi batal/retur/cetak |
| `apps/prototype/src/features/ppic/components/BonPrint.tsx` *(baru)* | Isi cetak bon (diminta vs dikeluarkan) |
| `apps/prototype/src/features/ppic/components/ReturnDialog.tsx` *(baru)* | Form retur sisa bahan (qty per baris + alasan) |
| `apps/prototype/src/features/ppic/pages/PpicBonsPage.tsx` | Klik baris → detail, alasan penolakan, filter status |
| `apps/prototype/src/features/warehouse/pages/WarehouseBonPage.tsx` *(baru)* | Halaman detail bon versi gudang: setujui sebagian / tolak / terima retur |
| `apps/prototype/src/features/warehouse/warehouse.api.ts` | `getBonPengambilan`, `approveBon(id, lines?)`, `rejectBon`, `listBonReturns`, `receiveReturn` |
| `apps/prototype/src/features/warehouse/pages/WarehouseTasksPage.tsx` | Baris "picking" menautkan ke halaman detail bon (dialog setujui dihapus) |
| `apps/prototype/src/mocks/erp/state.ts` | `BonPengambilan` + `issuedQty/issuedAt/issuedBy/cancel`; koleksi `materialReturns` + seed dari bon approved |
| `apps/prototype/src/mocks/ppic.mock.ts` | `GET /bons/:id`, `POST /bons/:id/cancel`, `POST /bons/:id/returns`, `GET /returns`, `POST /returns/:id/receive|cancel` |
| `apps/prototype/src/mocks/warehouse-bon.mock.ts` | `approve` menerima `lines` (validasi stok & qty diminta) |
| `apps/prototype/src/app/router.tsx` | Route `ppic/bons/:id` dan `warehouse/bon-pengambilan/:id` |
| `apps/prototype/src/locales/{en,id}/ppic.json`, `warehouse.json` | Key detail, retur, batal, cetak |

## Langkah
1. **Model** — perluas `BonPengambilan` + tipe `MaterialReturn` + seed retur (1 contoh dari bon approved).
2. **Backend** — approve sebagian, detail bon, batal, retur (buat/terima/batal) + validasi qty.
3. **UI PPIC** — halaman detail, dialog retur, cetak, daftar bon klik-baris + alasan penolakan.
   Daftar bon PPIC menautkan ke `/ppic/bons/:id`; layar Tugas Gudang menautkan ke `/warehouse/bon-pengambilan/:id`.
4. **UI Gudang** — halaman detail bon sendiri: qty per baris, setujui sebagian, tolak beralasan, terima retur.
5. **i18n**, `pnpm check`, e2e: approve sebagian → issuedQty & stok sesuai; batal sebelum approve;
   retur → stok masuk setelah diterima.
