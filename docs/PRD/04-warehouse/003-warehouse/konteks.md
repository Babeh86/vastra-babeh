# Konteks — 003 Warehouse

Status: **Draft**

## Latar belakang
Gudang mengubah saldo stok di [PRD §4.4](../../../PRD.md): barang masuk/keluar manual,
transfer antar cabang, dan stock opname. Saldo, mutasi, dan aturan nilainya didefinisikan di
[Inventory](../../03-inventory/003-inventory/spec.md); keduanya dikerjakan dalam branch
`dev/003-inventory-warehouse`.

## Kondisi sekarang (setelah 002)
- 3 cabang: Jakarta (pusat + produksi), Surabaya, Medan; akun `wh-jakarta`, `wh-surabaya`, `wh-medan`.
- Izin sudah dikatalogkan: `warehouse.{movement,transfer,opname,receipt}.{read,write}`.
- Penomoran `stockTransfer`, `stockOpname` sudah ada di Settings.

## Batasan
- Tanpa backend: transfer & opname di mock (localStorage), seed deterministik.
- Layar "tugas" (picking SJ, goods receipt, bon pengambilan/simpan) dibangun bersama modul
  pemiliknya; semuanya memanggil pintu mutasi yang sama.
- Notifikasi request transfer ke cabang tujuan = nomor 011.
