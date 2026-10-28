# Issue — 007 PPIC

Status: **Draft** · Modul: 07-ppic · Rujukan: [prd.md](prd.md) · [referensi-ppic.md](../../../referensi-ppic.md)

## Ringkasan
Rilis BOM & routing, MRP, ATP, jadwal, tracking, inventory control, bon, dan permintaan pembelian
**sudah terpasang**. Yang tersisa bukan lagi "belum ada layar", tapi **kedalaman alur**: jadwal belum
bisa diubah, PR belum terikat ke WO, bon belum punya detail/batal, tracking belum roll-up per
project, dan inventory masih read-only.

## Kondisi saat ini (terverifikasi di kode)

| Bagian | Kondisi | Bukti |
|---|---|---|
| BOM | Editor per order, multi-UoM, scrap, revisi R1..n | `BomEditor.tsx`, `PUT /ppic/order-requests/{id}/bom` |
| Routing | Editor, setup/run/queue/wait, beban & bottleneck dihitung | `RoutingEditor.tsx`, `withLoads()` |
| MRP | Gross-to-net + reservasi + safety + PO datang + MOQ + lead time | `mocks/erp/mrp.ts`, `POST .../mrp` |
| Release WO | Cek ATP; blokir 409 bila kurang | `POST /ppic/order-requests/{id}/plan` |
| Permintaan pembelian | Tinjau qty + urgensi (mendesak/segera/standar) sebelum kirim PR | `PpicPurchaseNeedsPage`, `PurchaseRequestDialog.tsx` |
| Jadwal | Timeline alur berikon + kalender per work center + kartu beban; kalender kerja di Settings | `PpicSchedulePage`, `CalendarMonth.tsx` |
| Tracking | Per WO: operasi aktual, material keluar, qty baik/reject | `PpicTrackingPage`, `/ppic/work-orders/{id}/progress` |
| Bon bahan | Pratinjau kebutuhan vs stok → kirim; contoh data 8 bon terhubung WO nyata | `PpicBonsPage`, `BonDialog.tsx`, `seedBonPengambilan()` |
| Inventory control | Bahan baku & barang jadi: stok, tercadang, tersedia, minimum | `PpicInventoryPage`, `/ppic/goods` |

## Gap yang masih ada

### P0 — alur yang belum utuh
1. **Bon belum punya detail & cetak.** Daftar sudah ada, tetapi belum ada halaman detail per bon,
   belum bisa dibatalkan PPIC, dan **alasan penolakan gudang belum tampil** di daftar walau sudah
   disimpan (`rejectedReason`).
2. **Bon vs realisasi belum terlihat.** PPIC tidak melihat qty yang benar-benar dikeluarkan gudang
   per baris + waktunya, dan belum ada pengembalian **sisa bahan** dari produksi ke gudang.
3. **Status Order Request tidak maju sendiri.** `in_production`/`done` hanya ada di seed; Production
   menyelesaikan WO tetapi OR tetap `ready`.
4. **Tracking belum roll-up.** Hanya per WO; belum ada progres per Order Request/project (satu OR
   bisa banyak WO), belum ada downtime/penyebab berhenti, dan tidak auto-refresh.
5. **Reschedule baru di level WO.** Belum bisa geser per operasi/drag di kalender; MPS mingguan
   belum ada.

### P1 — kontrol & ketertelusuran
6. **Tindak lanjut PR belum tampil di PPIC.** PPIC tidak melihat apakah PR-nya sudah diproses,
   sudah jadi PO, atau sudah diterima — hanya nomor PR.
7. **Reservasi stok belum otomatis.** MRP menghitung `reserved`, tetapi PPIC tidak membuat reservasi;
   reservasi hanya lewat API inventory.
8. **Inventory masih read-only.** Belum bisa menetapkan min/max dari layar PPIC, belum ada
   penerimaan **bahan baku** & **barang jadi** dari halaman PPIC, belum ada kartu stok per part.
9. **Alur per Project** (satu SO = banyak WO) belum ada.
10. **Library Produk** belum ada.
11. **Costing produksi** (material + labor + overhead; standar vs aktual) belum ada.

### P2 — lanjutan
12. Kitting/scan barcode bon, split/merge WO, close + variance, cutplan/nesting, setup matrix &
    finite capacity, ECN/ECO, subkontrak, CRP/OEE, line balancing.
## Sudah dibereskan (rilis sebelumnya)
`fromLibrary` palsu dihapus · alur BOM→Routing→MRP→Release · ATP saat release · beban mesin live
dari routing · MRP penuh · nomor OR/WO dari Settings · bottleneck/poLatest dihitung · 5 tugas PPIC
(PR, jadwal, bon, tracking, inventory control) · tab status berbaris + pencarian.

## Non-goals (fase 2)
- Cutplan/nesting, ECN formal, CRP penuh, OEE mendalam, line balancing, multi-pabrik.

## Dampak modul lain
- **Purchase (009)**: PR dari PPIC (butuh tautan balik ke WO + dedup).
- **Production (008)**: status WO → OR (in_production/done), downtime.
- **Warehouse (003)**: bon pengambilan, penerimaan bahan baku & FG.
- **Sales (005)**: progres project & "siap kirim".
- **Accounting (010)**: biaya produksi/HPP.

## Keputusan interview (rilis BOM & routing)
| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Prioritas rilis | **BOM + routing dulu** |
| 2 | Library Produk | Ditunda (P1) |
| 3 | Penulis BOM/routing | PPIC saja, tanpa approval |
| 4 | Revisi | Revisi sederhana R1..n; ECN formal P2 |
| 5 | Konversi UoM | Multi-UoM masuk P0 |
| 6 | Routing | Setup/run + operator + queue & wait |
| 7 | Material alternatif | Tidak dulu |

## Keputusan interview (rilis Jadwal & Kalender Kerja)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Prioritas rilis berikutnya | **Jadwal & reschedule** |
| 2 | Level reschedule | **Geser tanggal WO** (operasi menyusul dari routing) |
| 3 | Kapasitas mesin | Pakai kalender kerja: **24 jam − istirahat per shift − maintenance** |
| 4 | Maintenance | **Jam maintenance per mesin per bulan** (bukan blok per tanggal) |
| 5 | Jam istirahat | **Shift + menit istirahat per shift** |
| 6 | Hari kerja | **Hari kerja (Senin–Sabtu/Minggu) + daftar libur nasional** |
| 7 | Pengontrol | **PPIC + Superadmin**, izin terpisah dari `settings.config.manage` |
| 8 | Overload saat reschedule | **Dihitung ulang, tetap boleh overload** (peringatan, bukan blokir) |

**Intent (disetujui):** PPIC Jakarta membutuhkan kemampuan **menggeser tanggal Work Order** dan
**mengatur kalender kerja** (shift 24 jam dikurangi istirahat tiap shift, maintenance per mesin per
bulan, hari kerja + libur nasional) lewat Settings, sehingga kapasitas dan beban mesin mencerminkan
jam kerja nyata — bukan rumus tetap 7 jam × 22 hari.

**Di luar scope rilis ini:** finite capacity / blokir otomatis, blok maintenance per tanggal,
reschedule per operasi, drag-and-drop di kalender, shift detail per jam.

**Pertanyaan masih terbuka** (rilis berikutnya): costing standar vs aktual, MPS mingguan, alur per
project.

## Keputusan interview (rilis Bon Pengambilan)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Prioritas rilis | **Lengkapi bon pengambilan** |
| 2 | Bon boleh sebagian? | **Boleh** — gudang boleh menyetujui qty lebih kecil dari permintaan |
| 3 | Sisa bahan | **Pengembalian manual** dari PPIC setelah WO selesai |
| 4 | Hak batal | PPIC **batal sebelum** gudang menyetujui; setelah itu koreksi lewat retur |
| 5 | Tampilan detail | **Halaman detail penuh** + cetak (`PrintPreview`) |
| 6 | Alur retur sisa | **PPIC buat → gudang terima** → stok masuk |

**Intent (disetujui):** PPIC membutuhkan **halaman detail bon pengambilan** yang menampilkan baris
material, status, **qty aktual yang dikeluarkan gudang**, dan **alasan penolakan**; bisa
**membatalkan bon sebelum disetujui**, serta membuat **pengembalian sisa bahan** yang harus
**diterima gudang** sebelum stok bertambah.

**Di luar scope rilis ini:** kitting/scan barcode, split/merge WO, roll-up project, status Order
Request otomatis, MPS, costing, Library Produk.

**Contoh data:** 8 bon pengambilan seed dibuat dari Work Order + BOM nyata (status submitted /
approved / rejected) — lihat `seedBonPengambilan()` di `mocks/erp/state.ts`.