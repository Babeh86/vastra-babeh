# PRD — 003 Inventory

Status: **Draft**

Modul: 03-inventory · Rujukan: [PRD induk §4.3](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Semua orang bisa melihat stok seluruh perusahaan per cabang dan jenis gudang, dengan **satu harga
Inventory** untuk semua cabang dan riwayat setiap pergerakan (siapa, kapan, dari/ke mana, dokumen apa).

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Semua peran | Melihat stok, nilai, riwayat part | Semua cabang (lihat) |
| Superadmin | Menambah part langsung dari layar Inventory | Semua |
| Warehouse | Meminta transfer dari detail part | Cabang sendiri |

## Fitur
- **Daftar stok**: per part qty per cabang (Jakarta | Surabaya | Medan), total, harga Inventory, nilai,
  tanda di bawah minimum; tab Semua · Stock · Finish Good (WIP + FG) · Reject; filter cabang, kategori,
  di bawah minimum; kartu KPI yang bisa diklik; ekspor CSV.
- **Detail part**: saldo per cabang × jenis gudang, riwayat pergerakan lengkap dengan filter.
- Jenis gudang: `stock` (barang beli/retur), `wip`, `fg` (hanya Jakarta), `reject` (tanpa nilai).

## Perubahan dari keputusan 007–011
- **Harga Inventory berubah dari pembelian di cabang mana pun**: barang pembelian kini diterima di
  gudang yang meminta (pusat atau cabang), jadi aturan "barang dari supplier hanya masuk di Jakarta"
  dihapus. Rumus rata-rata bergerak tetap atas qty seluruh perusahaan (009).
- **Reservasi stok per project**: stok yang dicadangkan PPIC tampil terpisah; **tersedia = qty −
  tercadang**. Ketersediaan di quotation (Ready/Indent) dan MRP memakai qty tersedia (007).
- **Stok barang jadi (FG) per project**: FG hasil produksi terikat ke project/SO dan dinilai dengan
  **biaya aktual produksi** WO, bukan harga Inventory (008).
- Detail part menampilkan **riwayat harga beli** (009).

## Aturan bisnis
- Satu harga Inventory untuk semua cabang; berubah hanya oleh barang masuk berharga (pembelian),
  dengan rata-rata bergerak; keluar/transfer/retur/opname memakai harga saat itu.
- Reject tanpa nilai. Stok tidak boleh minus (409).
- Riwayat pergerakan tidak bisa diubah atau dihapus.
- Stok tercadang hanya bisa dipakai project pemiliknya; dilepas bila SO dibatalkan.

## Hubungan dengan modul lain
- **Masuk**: semua pergerakan dari Warehouse (003), Sales (005), PPIC/Production (007/008),
  Purchase (009).
- **Keluar**: stok & harga untuk Quotation, HPP Engineering, MRP, perbandingan harga PO, HPP di laporan
  Accounting, nilai stok di Dashboard.

## Di luar cakupan
- Stok per rak/lokasi, lot/serial number, konversi multi-satuan.

## Pertanyaan terbuka
- Tidak ada.

## Keputusan
- 2026-10-05: Satu harga untuk semua cabang; qty per cabang; tanpa stok per rak.
- 2026-10-09: Pembelian bisa masuk di cabang peminta (mengubah harga Inventory); reservasi per project;
  FG per project dengan biaya aktual. PRD ditulis ulang dari yang sudah dibangun.
