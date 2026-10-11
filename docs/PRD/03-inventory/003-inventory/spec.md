# Spec — 003 Inventory

Status: **Selesai** (10 Okt 2026)

Branch: `dev/003-inventory-revisi` · Rujukan: [PRD §4.3](../../../PRD.md)

## Tujuan
Setiap part punya saldo per cabang dan per jenis gudang, setiap perubahan saldo tercatat sebagai
mutasi bernilai (siapa, kapan, dari/ke mana, dokumen apa), dan semua peran bisa melihat stok
seluruh perusahaan beserta riwayatnya.

## Model data (inti modul)

**Saldo** — satu baris per `(partId, branchId, store)`:
`qty` (Decimal). **Tidak ada harga per cabang**: nilai = `qty × Part.avgPrice` (harga Inventory perusahaan).

`store` (jenis gudang):
| store | Isi | Cabang |
|---|---|---|
| `stock` | barang dari luar (beli, retur customer "salah part") | semua |
| `wip` | hasil produksi setengah jadi | Jakarta |
| `fg` | barang jadi siap kirim | Jakarta |
| `reject` | barang reject — **tanpa nilai** | semua |

**Mutasi** — append-only, tidak bisa diedit/dihapus:
`number, date, type, partId, branchId, store, qty (+/−), unitCost, value, balanceAfter,
refType, refNumber, counterparty {kind: customer|supplier|branch|production|other, id?, name},
userId, note`.

`type`: `OPENING`, `PURCHASE_IN`, `SALES_OUT`, `RETURN_IN`, `PROD_ISSUE`, `PROD_RECEIPT`,
`TRANSFER_OUT`, `TRANSFER_IN`, `ADJUST` (opname), `MANUAL_IN`, `MANUAL_OUT`, `SCRAP`.

**Aturan nilai — satu harga untuk semua cabang**
- **Harga Inventory perusahaan** (`Part.avgPrice`) adalah satu-satunya harga stok, sama di semua
  cabang. Harga ini patokan untuk barang yang dijual / di-invoice (Quotation, SO, invoice, HPP
  Engineering, perbandingan harga PO).
- Harga hanya berubah saat **barang masuk berharga di pusat** (pembelian / barang masuk manual
  dari supplier di Jakarta), dengan rata-rata bergerak atas qty seluruh perusahaan:
  `avgPrice baru = (qty total × avgPrice + qty masuk × harga) ÷ (qty total + qty masuk)`
  (qty total = `stock` + `wip` + `fg` semua cabang; `reject` tidak dihitung).
- Keluar, transfer, retur, opname: memakai `avgPrice` saat itu, tidak mengubahnya.
- Reject: qty bertambah di `reject`, nilai 0.
- Stok tidak boleh minus (409 `insufficient_stock`).
- `Part.lastBuyPrice` diperbarui oleh barang masuk berharga.

## Cakupan — layar

Menu baru **"Gudang"** (setelah Master data); layar tulis ada di [Warehouse](../../04-warehouse/003-warehouse/spec.md).

### A. Inventory — `/inventory` (P-02) · semua peran (`inventory.stock.read`)
- Tabel per part: kode, nama, kategori, satuan, **qty per cabang** (Jakarta | Surabaya | Medan),
  total qty, **harga Inventory** (`Part.avgPrice`), nilai, indikator **di bawah minimum** (per
  cabang, dari `minQty`).
- Tab store: **Semua · Stock · Finish Good (WIP + FG) · Reject**.
- Filter cabang (default cabang user; Superadmin "Semua"), kategori, "di bawah minimum".
- Kartu KPI: nilai stok total, jumlah item di bawah minimum, item tidak bergerak > 90 hari,
  jumlah transfer berjalan. Kartu bisa diklik → filter.
- Tombol **Part baru** (Superadmin) → membuka form Part dari Master Data (form yang sama).
- Ekspor CSV.

### B. Detail part — `/inventory/:partId` (P-04)
- Header: kode, nama, kategori, satuan, avgPrice, harga jual, gambar.
- Saldo per cabang × store (qty, nilai dengan harga Inventory, minimum). Di baris cabang lain ada tombol
  **Minta transfer** (Warehouse) → form transfer terisi.
- **Riwayat** (timeline + tabel): tanggal, jenis, nomor dokumen, dari/ke, qty ±, harga, saldo
  setelahnya, oleh siapa. Filter cabang/jenis/rentang tanggal. Pertama masuk & terakhir keluar
  ditonjolkan di header.

## Kontrak untuk modul lain
```
GET  /inventory/stock?partId=&branchId=&store=   → saldo (dipakai Quotation "Ready/Indent", MRP)
```
Penulisan saldo hanya lewat `POST /warehouse/movements` ([Warehouse](../../04-warehouse/003-warehouse/spec.md)),
jadi aturan nilai & stok minus hanya ditulis sekali.

## Endpoint
```
GET  /inventory/items?q=&branchId=&store=&categoryId=&belowMin=&page=&pageSize=&sort=
     → InventoryItem[] (part + saldo per cabang × store, ringkas)
GET  /inventory/items/{partId}                 → detail + saldo lengkap
GET  /inventory/summary?branchId=              → kartu KPI
GET  /inventory/stock?partId=&branchId=&store= → Balance[]
```

## Seed demo
- Saldo awal (`OPENING`) untuk part aktif: Jakarta penuh, Surabaya & Medan sebagian;
  ±10 part sengaja di bawah minimum, beberapa nol (supaya Quotation nanti menampilkan "Indent").
- Riwayat 90 hari: pembelian, pengeluaran ke customer, pengambilan produksi.
- FG/WIP Jakarta: 4–6 item produk jadi (kategori baru **Produk Jadi** di referensi).

## Di luar cakupan
- Layar tulis (barang masuk/keluar, transfer, opname) — Warehouse.
- Draft AR/AP (010), notifikasi email & pusat notifikasi (011), stok per lokasi/rak,
  lot/serial number, multi-satuan konversi.

## Kriteria selesai
- [x] Inventory menampilkan qty per cabang & store, nilai, dan tanda di bawah minimum
- [x] Detail part menampilkan saldo + riwayat lengkap; harga Inventory berubah sesuai rumus setelah barang masuk dari supplier
- [x] Barang keluar melebihi stok ditolak 409 dengan pesan jelas
- [x] Semua teks en + id; `pnpm check` lolos

## Keputusan (2026-10-05)
- Satu harga untuk semua cabang: harga Inventory perusahaan, tanpa rata-rata per cabang; jadi
  patokan untuk barang yang dijual / di-invoice. Qty terpisah per cabang.
- Tidak ada stok per lokasi/rak.
