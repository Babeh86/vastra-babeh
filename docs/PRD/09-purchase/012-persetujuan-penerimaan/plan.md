# Plan â€” 012 Persetujuan Penerimaan (Purchasing)

Status: **Selesai**

Kontrak bersama. Sisi Gudang ada di [plan Warehouse 012](../../04-warehouse/012-penerimaan-gudang/plan.md), sisi AP di [plan Accounting 012](../../10-accounting/012-ap-invoice/plan.md).

## Kontrak data (dipakai ketiga modul)
```ts
type GoodsReceipt = {
  id; number;            // GR/2026/10/xxxx
  poId; poNumber; vendorName;
  destinationBranchId;
  receivedAt;
  status: "pending" | "approved" | "replacement"; // Menunggu / Disetujui / Minta Ganti
  lines: { id; partCode; partName; ordered; received /* baik */; reject; rejectReason? }[];
  recordedBy: string;
  decidedBy?: string; decidedAt?: string;
  replacement?: { actions: ("ship_shortage" | "replace_reject")[]; dueDate: string; reason: string };
};
```
Perubahan dari bentuk lama: `status` lama (`all`/`partial`) dihapus; kelengkapan dihitung dari qty.

## Endpoint (mock `purchase.mock.ts`, kontrak di `purchase.api.ts`)
| Metode | Path | Izin | Efek |
|---|---|---|---|
| GET | `/purchase/receipts?status=` | `purchase.receipt.read` | daftar GR |
| POST | `/purchase/receipts` | `warehouse.receipt.write` | buat GR `pending`; cek cabang, qty â‰¤ sisa PO, alasan reject wajib |
| POST | `/purchase/receipts/{id}/approve` | `purchase.receipt.approve` | lihat "Approve" di bawah |
| POST | `/purchase/receipts/{id}/request-replacement` | `purchase.receipt.approve` | status `replacement`, simpan tindakan & jatuh tempo |
| GET | `/purchase/orders?filter[destinationBranchId]=` | `purchase.order.read` | (tambah filter) dipakai daftar PO terbuka Gudang |

## Approve (satu fungsi, semua-atau-tidak-sama-sekali)
1. Pastikan GR `pending`; kalau tidak â†’ 409.
2. Hitung qty baik per item; mutasi `PURCHASE_IN` (store `stock`, harga PO) dan `MANUAL_IN` (store `reject`) lewat `post()` yang sudah ada. Bila `post()` mengembalikan error â†’ kembalikan 409 tanpa menulis apa pun. Urutan: validasi semua baris dulu, baru tulis.
3. Hitung ulang qty baik kumulatif per baris PO dari semua GR `approved` untuk PO itu. Semua terpenuhi â†’ PO `received`; selain itu â†’ `partial`.
4. Buat satu draft AP (`payables.insert`, status `awaiting_invoice`): total = Î£ qty baik Ã— harga PO; `poNumber`, `grNumber`, `vendorName`, `branchId`; jatuh tempo = tanggal terima + 30 hari (default; tidak ada termin di PO mock).
5. Ubah GR â†’ `approved` + `decidedBy/At`.

Catatan: langkah 2â€“5 ditulis di satu handler; di mock tidak ada transaksi, jadi urutannya dibuat sehingga validasi selesai sebelum penulisan pertama.

## File yang disentuh
| File | Perubahan |
|---|---|
| `mocks/purchase.mock.ts` | Handler baru: approve, request-replacement; ubah POST receipts (tanpa `post()`). Filter PO per cabang. |
| `mocks/erp/state.ts`, `mocks/erp/purchase.ts` | Bentuk GR baru pada seed (seed lama dipetakan ke `approved`). |
| `mocks/master/permissions.ts` | Tambah `purchase.receipt.approve` ke katalog. Peran: Purchasing & Purchasing Manager dapat; Warehouse dapat `purchase.order.read`. |
| `features/purchase/purchase.api.ts` | Tipe GR baru, hook `useApproveReceipt`, `useRequestReplacement`. |
| `features/purchase/pages/GoodsReceiptsPage.tsx` | Diubah jadi "Persetujuan Penerimaan" (daftar GR pending/replacement + aksi). |
| `features/purchase/components/ReplacementDialog.tsx` (baru) | Form minta ganti. |
| `features/purchase/pages/PurchaseOrdersPage.tsx` | Hapus tombol Terima (dipindah ke Gudang). |
| `app/navigation.tsx`, `router.tsx` | Label menu diganti; route tetap `/purchase/receipts`. |
| `locales/{en,id}/purchase.json`, `app.json` | Kunci baru. |

## Verifikasi
- Purchasing: setujui GR â†’ stok Inventory bertambah; AP draft muncul di Accounting.
- Minta ganti â†’ PO tetap *Partial*; GR berstatus *Minta Ganti*.
- Warehouse mencoba approve (lewat API) â†’ 403.
- Setelah GR pengganti disetujui dan total qty baik â‰¥ qty PO â†’ PO *Diterima penuh*.
