# Plan — 003 Warehouse · Rilis Retur Reject ke Vendor

Status: **Disetujui** · Rujukan: [spec.md](spec.md)

## Keputusan teknis
- **Nomor** dari penomoran Settings: pakai `docType` `goodsReceipt`? Tidak — dokumen ini butuh prefiks
  sendiri. Pakai `issueNumber("salesReturn", code)`? Juga tidak. Solusi paling sederhana tanpa
  menambah jenis dokumen baru: nomor `RRV/{YYYY}/{MM}/{SEQ:4}` dihitung dari `issueNumber("rejectReturn", code)`
  setelah menambah `rejectReturn` ke `DOC_PREFIX` + `DOC_PATTERNS` Settings (pola bisa diubah PPIC/Superadmin).
- **Stok keluar** memakai `post({ type: "MANUAL_OUT", store: "reject" })` — store reject tidak bernilai,
  jadi harga Inventory tidak berubah (sesuai PRD: reject tanpa nilai).
- **Sisa reject** dihitung dari `GoodsReceipt.lines[].qtyReject` dikurangi total retur non-draft
  (draft belum mengurangi, jadi tidak perlu dikurangi untuk validasi draft; yang dikurangi hanya `sent`).
- **Draft** boleh diubah; saat dikirim seluruh baris diposting sekaligus.

## File yang disentuh

| File | Perubahan |
|---|---|
| `apps/prototype/src/mocks/erp/state.ts` | tipe `VendorReturn` + koleksi `vendorReturns` + seed 2 contoh (1 draft, 1 sent) dari GR seed |
| `apps/prototype/src/mocks/warehouse-bon.mock.ts` (atau file baru `vendor-return.mock.ts`) | handler CRUD + send + tugas `vendor_return` |
| `apps/prototype/src/mocks/settings.mock.ts` | `rejectReturn` di `DOC_PREFIX` & `DOC_PATTERNS` |
| `apps/prototype/src/features/warehouse/warehouse.api.ts` | tipe `VendorReturn`, API + hooks |
| `apps/prototype/src/features/warehouse/pages/VendorReturnsPage.tsx` *(baru)* | daftar retur + tab status |
| `apps/prototype/src/features/warehouse/pages/VendorReturnPage.tsx` *(baru)* | detail, kirim, hapus, cetak |
| `apps/prototype/src/features/warehouse/components/VendorReturnPrint.tsx` *(baru)* | surat pengantar |
| `apps/prototype/src/features/purchase/pages/GoodsReceiptsPage.tsx` | tombol "Retur ke vendor" pada GR yang punya reject |
| `apps/prototype/src/features/warehouse/pages/WarehouseTasksPage.tsx` | tugas `vendor_return` (href ke detail) |
| `apps/prototype/src/app/router.tsx` + `navigation.tsx` | rute & menu |
| `apps/prototype/src/locales/{en,id}/warehouse.json` | key retur reject |

## Langkah
1. **Model & seed** — `VendorReturn`, koleksi, nomor `RRV` di Settings, 2 contoh data dari GR seed.
2. **Backend** — CRUD draft, `send` (stok reject −), validasi sisa reject, tugas `vendor_return`.
3. **UI** — daftar, detail (+kirim/hapus), cetak, tombol dari GR, menu & rute.
4. **i18n**, `pnpm check`, e2e: buat dari GR → draft; kirim → stok reject turun; kirim dua kali → 409.
