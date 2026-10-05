# Konteks — 003 Inventory + Warehouse

## Latar belakang
Stok adalah titik temu hampir semua alur di [PRD §4.3–4.4](../PRD.md): Quotation menampilkan
"Ready {cabang} / Indent", SO mengecek stok cabang, Engineering memberi peringatan stok kurang,
PPIC menjalankan MRP dan bon pengambilan, Purchase menerima barang, Accounting membaca nilai
stok keluar sebagai HPP. Karena itu stok dibangun sebelum modul-modul tersebut.

## Kondisi sekarang (setelah 002)
- Master Part punya `avgPrice`, `lastBuyPrice`, `minQty` per cabang; belum ada saldo stok.
- 3 cabang: Jakarta (produksi, 6 lokasi termasuk Gudang FG & Area Reject), Surabaya, Medan.
- User terikat ke satu cabang (Superadmin: semua); akun `wh-jakarta`, `wh-surabaya`, `wh-medan`.
- Izin sudah dikatalogkan: `inventory.stock.read`, `warehouse.{movement,transfer,opname,receipt}.{read,write}`.
- Penomoran `stockTransfer`, `stockOpname` sudah ada di Settings.
- `packages/utils` punya aritmatika Decimal (`sumDecimals`, `multiplyDecimal`, `roundDecimal`, …).

## Batasan
- Tanpa backend: saldo & mutasi di mock (localStorage), seed deterministik.
- Modul pemakai (Sales, Purchase, PPIC, Production, Accounting) belum ada. Modul ini cukup
  menyediakan **satu pintu mutasi** yang nanti mereka panggil; layar "tugas" (picking SJ, goods
  receipt, bon pengambilan/simpan) dibangun bersama modul pemiliknya.
- Notifikasi email & pusat notifikasi = nomor 011; di sini cukup penanda di daftar.
