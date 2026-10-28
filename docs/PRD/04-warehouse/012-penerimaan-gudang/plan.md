# Plan â€” 012 Penerimaan Barang (Gudang)

Status: **Selesai**

Kontrak data & endpoint bersama (`/purchase/receipts`) dijelaskan di [plan Purchase 012](../../09-purchase/012-persetujuan-penerimaan/plan.md). Bagian ini hanya sisi Gudang.

## File yang disentuh
| File | Perubahan |
|---|---|
| `apps/prototype/src/features/warehouse/warehouse.api.ts` | Tambah `useWarehouseOpenPos(branch)`, `useWarehouseReceipts()`, `useRecordGoodsReceipt()` (POST `/purchase/receipts`). |
| `apps/prototype/src/features/warehouse/pages/WarehouseReceiptsPage.tsx` (baru) | `@floorplan P-02`. Dua tab: *PO terbuka* (aksi Catat) dan *Penerimaan* (daftar GR cabang). |
| `apps/prototype/src/features/warehouse/components/GoodsReceiptDialog.tsx` (pindah dari purchase) | Form qty baik / reject / alasan. Kurang dihitung otomatis. |
| `apps/prototype/src/app/navigation.tsx` | Hapus `goods-receipts` dari grup purchase; tambah `warehouse-receipts` di grup warehouse (`warehouse.receipt.read`). |
| `apps/prototype/src/app/router.tsx` | Route `warehouse/receipts`. |
| `apps/prototype/src/features/purchase/pages/PurchaseOrdersPage.tsx` | Hapus tombol Terima & import dialog. |
| `apps/prototype/src/mocks/warehouse-bon.mock.ts` | Tugas `receipt` mengarah ke `/warehouse/receipts`, hitung GR pending. |
| `apps/prototype/src/locales/{en,id}/warehouse.json`, `app.json` | Kunci baru (`receipts.*`, `nav.warehouseReceipts`). |

## Langkah
1. Pindahkan `GoodsReceiptDialog` ke warehouse; ubah submit ke `useRecordGoodsReceipt`.
2. Buat `WarehouseReceiptsPage` (tab PO terbuka + Penerimaan). Filter PO memakai `destinationBranchId` = cabang pengguna (Superadmin: semua cabang).
3. Pasang navigasi dan route; hapus menu dan tombol lama.
4. Tambah kunci i18n en + id.
5. `pnpm check`.

## Verifikasi
- Login `warehouse` cabang Surabaya: PO terkirim ke Surabaya tampil, PO Jakarta tidak.
- Catat GR â†’ muncul "Menunggu Keputusan"; stok di Inventory tidak berubah.
- Menu Pembelian tanpa "Goods Receipt".
