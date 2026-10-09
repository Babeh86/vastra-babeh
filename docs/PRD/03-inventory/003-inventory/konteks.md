# Konteks — 003 Inventory

Status: **Draft**

## Latar belakang
Stok adalah titik temu hampir semua alur di [PRD §4.3](../../../PRD.md): Quotation menampilkan
"Ready {cabang} / Indent", SO mengecek stok cabang, Engineering memberi peringatan stok kurang,
PPIC menjalankan MRP dan bon pengambilan, Purchase menerima barang, Accounting membaca nilai
stok keluar sebagai HPP. Karena itu stok dibangun sebelum modul-modul tersebut. Layar tulis
(barang masuk/keluar, transfer, opname) ada di [Warehouse](../../04-warehouse/003-warehouse/spec.md);
keduanya dikerjakan dalam branch `dev/003-inventory-warehouse`.

## Kondisi sekarang (setelah 002)
- Master Part punya `avgPrice`, `lastBuyPrice`, `minQty` per cabang; belum ada saldo stok.
- 3 cabang: Jakarta (produksi, 6 lokasi termasuk Gudang FG & Area Reject), Surabaya, Medan.
- User terikat ke satu cabang (Superadmin: semua).
- Izin sudah dikatalogkan: `inventory.stock.read`.
- `packages/utils` punya aritmatika Decimal (`sumDecimals`, `multiplyDecimal`, `roundDecimal`, …).

## Batasan
- Tanpa backend: saldo & mutasi di mock (localStorage), seed deterministik.
- Modul pemakai (Sales, Purchase, PPIC, Production, Accounting) belum ada. Modul ini cukup
  menyediakan **satu pintu mutasi** yang nanti mereka panggil.
- Notifikasi email & pusat notifikasi = nomor 011; di sini cukup penanda di daftar.
