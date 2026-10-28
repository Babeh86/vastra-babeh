# Issue — 003 Warehouse

Status: **Draft** · Modul: 04-warehouse · Rujukan: [prd.md](prd.md) · [spec.md](spec.md)

## Ringkasan
Alur gudang (barang masuk/keluar, transfer, opname, layar tugas) **sudah terpasang**. Sisa gap bukan
"belum ada layar", tetapi **kedalaman tindakan di layar tugas**: beberapa tugas hanya bisa ditindak
dari layar lain, tidak ada riwayat tugas, dan tidak ada penugasan/prioritas.

## Kondisi saat ini (terverifikasi di kode)

| Bagian | Kondisi | Bukti |
|---|---|---|
| Barang masuk/keluar | Form manual + nomor otomatis; stok lewat satu pintu `post()` | `MovementFormModal`, `movements.mock` |
| Transfer | Requested → Approve (stok asal −) → Terima (tujuan +), batal wajib alasan | `transfers.mock` |
| Opname | Draft → Counting → Review → Posted (ADJUST) + berita acara | `opnames.mock`, `OpnamePage` |
| Layar tugas | Gabungan picking SJ, goods receipt PO, bon pengambilan, bon simpan; kartu & baris **kini bisa diklik** | `WarehouseTasksPage` |
| Bon pengambilan | Halaman detail gudang: setujui sebagian / tolak / terima retur | `WarehouseBonPage` |
| Bon simpan | Detail lewat modal + terima (stok FG masuk) | `WarehouseTasksPage` |
| Cakupan cabang | Semua aksi dibatasi cabang user (Superadmin semua) | `canAct`/`canActOn` |

## Gap yang masih ada

### P0 — alur yang belum utuh
1. **Retur reject ke vendor (009) belum ada.** PRD menyebutnya di layar tugas, tetapi belum ada
   dokumen/halaman untuk mencatat barang reject dikirim balik ke vendor.
2. **Tugas tidak punya riwayat / arsip.** Setelah dikerjakan, tugas hilang dari daftar tanpa jejak
   "sudah selesai oleh siapa, kapan". Tidak ada filter "selesai".
3. **Picking SJ belum punya tombol aksi di layar tugas.** Baris hanya membuka daftar surat jalan;
   gudang harus mencari SJ-nya lagi.
4. **Bon simpan belum punya halaman sendiri** (masih modal) dan belum bisa dilihat PPIC.
5. **Tidak ada penugasan/prioritas tugas** (mis. tandai "dikerjakan", target waktu, catatan).

### P1 — kontrol & ketertelusuran
6. **Kartu KPI belum menampilkan beban kerja per jenis** secara akurat — picking/receipt dihitung
   dari daftar tugas, bukan dari dokumen sumber, dan tanpa filter cabang eksplisit.
7. **Tanpa pencarian/filter di layar tugas** (nomor dokumen, jenis, cabang) saat daftar panjang.
8. **Transfer: belum ada penerimaan sebagian** dan belum ada bukti terima (foto/nama penerima).
9. **Opname: belum ada penugasan penghitung** dan belum ada lampiran foto selisih.
10. **Laporan gudang** (kartu stok per part, mutasi per periode, sisa transfer) belum ada di modul ini.

### P2 — lanjutan
11. Barcode/scan untuk picking & penerimaan, cetak label rak, penempatan (put-away), dan mobile layout.

## Sudah dibereskan (rilis sebelumnya)
Layar tugas gabungan · bon pengambilan dengan persetujuan sebagian + retur sisa · detail bon simpan ·
kartu & baris tugas dapat diklik · penerimaan pembelian di cabang peminta · cakupan per cabang.

## Non-goals
Barcode/scan, put-away, mobile app, integrasi hardware timbangan.

## Dampak modul lain
- **Sales (005)**: picking surat jalan.
- **PPIC (007)**: bon pengambilan & bon simpan.
- **Purchase (009)**: goods receipt & retur reject ke vendor.
- **Inventory (003)**: saldo & mutasi sebagai satu-satunya jalur perubahan stok.

## Keputusan interview (rilis Retur Reject ke Vendor)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Prioritas rilis | **Retur reject ke vendor** |
| 2 | Sumber dokumen | **Dari Goods Receipt** yang punya baris reject |
| 3 | Alur | **Draft → Dikirim** (stok reject berkurang saat dikirim) |
| 4 | Nilai & penggantian | **Tanpa nilai, PO tetap sama** (tanpa nota kredit) |
| 5 | Tampilan | **Halaman detail + cetak** surat pengantar |

**Intent (disetujui):** Gudang cabang dapat membuat **Retur Reject ke Vendor** dari sebuah Goods
Receipt, berisi qty reject yang belum diretur. Dokumen berstatus **Draft → Dikirim**; saat dikirim
stok gudang reject berkurang (tanpa nilai, PO tetap sama). Tersedia halaman detail dan cetak surat
pengantar, nomor otomatis, serta jejak siapa & kapan.

**Di luar scope rilis ini:** nota kredit, approval Purchasing, foto bukti kirim, barcode/scan.