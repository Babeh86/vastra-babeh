# PRD — 003 Warehouse

Status: **Draft**

Modul: 04-warehouse · Rujukan: [PRD induk §4.4](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Gudang tiap cabang mencatat semua barang masuk dan keluar lewat satu pintu, memindahkan stok antar
cabang, menghitung stok fisik (opname), dan mengerjakan tugas dari modul lain dari satu layar tugas.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Warehouse (tiap cabang) | Barang masuk/keluar, transfer, opname, layar tugas, permintaan pembelian cabang | Cabang sendiri |
| Superadmin | Semua | Semua |

## Alur
```
Transfer: cabang peminta → Requested → cabang asal Approve (stok asal −, In Transit) → tujuan Terima (+)
          Batal sebelum Received → stok kembali ke asal
Opname:   Draft (snapshot) → Counting → Review (selisih) → Posted (ADJUST)
Tugas:    picking SJ · goods receipt PO · bon pengambilan · bon simpan · retur → kerjakan → stok bergerak
```

## Fitur
- **Barang masuk/keluar manual** dengan asal/tujuan (customer, supplier, produksi, lainnya) dan nomor
  dokumen otomatis.
- **Transfer antar cabang** dengan tab masuk/keluar dan jumlah yang menunggu aksi.
- **Stock opname** dengan lembar hitung dan berita acara yang bisa dicetak.

## Perubahan dari keputusan 007–011
- **Penerimaan barang pembelian di cabang peminta** (009): Goods Receipt per PO dikerjakan Warehouse
  gudang tujuan; larangan barang dari supplier di luar Jakarta dihapus.
- **Permintaan pembelian dari cabang** dibuat Warehouse cabang ke Purchasing pusat (009).
- **Layar tugas gudang** (baru): satu daftar per cabang berisi picking SJ (005), goods receipt (009),
  persetujuan bon pengambilan (007), penerimaan bon simpan FG (008), retur reject ke vendor (009).
- **Bon pengambilan** disetujui Warehouse → stok keluar ke produksi; **bon simpan** diterima → masuk FG
  per project.

## Aturan bisnis
- Semua perubahan saldo lewat satu pintu mutasi (aturan nilai & stok minus ditulis sekali).
- Warehouse hanya bertindak untuk cabangnya (403); Superadmin semua.
- Transfer: stok asal berkurang saat Approve, tujuan bertambah saat diterima; batal wajib alasan.
- Opname tanpa membekukan gudang; selisih dihitung terhadap qty saat posting, dengan peringatan bila
  ada mutasi sejak snapshot.
- Barang masuk manual tanpa dokumen PO memakai harga Inventory (tidak mengubah harga).

## Hubungan dengan modul lain
- **Masuk**: SJ (005), bon pengambilan (007), bon simpan (008), PO (009).
- **Keluar**: saldo & riwayat ke Inventory (003); barang keluar/masuk sebagai dasar AR/AP (010).

## Di luar cakupan
- Stok per rak, barcode/scan wajib, ekspedisi.

## Pertanyaan terbuka
- **Barang masuk manual dari supplier** (tanpa PO): usul hanya Superadmin (untuk koreksi); pembelian
  normal wajib lewat PO + Goods Receipt.

## Keputusan
- 2026-10-05: Transfer berkurang saat Approve; opname tanpa bekukan gudang; layar tugas dibangun
  bersama modul pemiliknya.
- 2026-10-09: Barang pembelian diterima di gudang cabang peminta; Warehouse cabang membuat permintaan
  pembelian. PRD ditulis ulang dari yang sudah dibangun.
