# Spec — 003 Inventory + Warehouse

Branch: `dev/003-inventory-warehouse` · Rujukan: [PRD §4.3, §4.4](../PRD.md)

## Tujuan
Setiap part punya saldo per cabang dan per jenis gudang, setiap perubahan saldo tercatat sebagai
mutasi bernilai (siapa, kapan, dari/ke mana, dokumen apa), dan gudang bisa melakukan barang
masuk/keluar manual, transfer antar cabang, dan stock opname.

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

**Pembelian hanya lewat pusat**
- Purchasing dan Accounting hanya ada di kantor pusat (Jakarta). Barang dari supplier hanya
  boleh masuk di cabang Jakarta (`PURCHASE_IN` / barang masuk manual dari supplier ditolak 422 di
  cabang lain).
- Cabang Surabaya & Medan mendapat barang lewat **transfer dari Jakarta** (atau cabang lain).
  Barang masuk manual di cabang hanya untuk asal "lainnya" (koreksi, temuan) dan memakai harga
  Inventory — tanpa input harga.

## Cakupan — layar

Menu baru **"Gudang"** (setelah Master data):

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

### C. Barang Masuk / Keluar — `/warehouse/movements` (P-02) · `warehouse.movement.write`
- Daftar semua mutasi (filter cabang, jenis, store, tanggal, part); klik baris → dokumen sumber
  atau detail part.
- Tombol **Barang masuk** / **Barang keluar** → form: cabang (terkunci ke cabang user kecuali
  Superadmin), store, tujuan/asal (customer, supplier, produksi, lainnya + nama), tanggal,
  baris part (part, qty, harga — harga hanya diisi untuk masuk dari supplier di Jakarta; selain itu
  otomatis harga Inventory),
  catatan. Nomor dari penomoran baru `stockMovement`.
- Keluar ke customer / masuk dari supplier ditandai `counterparty`, jadi Accounting (010) bisa
  membaca dan membuat draft AR/AP dari mutasi ini.

### D. Transfer stok — `/warehouse/transfers` (P-02 + detail modal) · `warehouse.transfer.write`
- *Status*: **Requested → Approved (In Transit) → Received**, atau **Cancelled** (wajib alasan,
  hanya sebelum Received).
- Dibuat oleh cabang **peminta** (dari tombol Minta transfer atau tombol Transfer baru):
  cabang asal, cabang tujuan, baris part + qty, catatan.
- **Approve** oleh gudang cabang asal → stok asal berkurang (`TRANSFER_OUT`), status In Transit.
- **Terima** oleh gudang cabang tujuan → stok tujuan bertambah (`TRANSFER_IN`).
- **Batal** setelah Approve → stok dikembalikan ke asal (`TRANSFER_IN` balik ke asal).
- Tab: **Masuk ke cabang saya · Keluar dari cabang saya · Semua**; angka di tab = yang menunggu aksi.
- Gudang hanya boleh aksi untuk cabangnya sendiri (server menolak 403), Superadmin semua.

### E. Stock opname — `/warehouse/opname` + `/warehouse/opname/:id` (P-02 + P-04)
- *Status*: **Draft → Counting → Review → Posted** (atau Cancelled).
- Buat: cabang, store, filter kategori/lokasi (opsional) → sistem mengambil **snapshot** qty.
- Counting: lembar hitung (kode, nama, satuan, qty sistem disembunyikan opsional, qty fisik,
  catatan). Input cepat per baris; bisa simpan sebagian.
- Review: selisih per baris (qty & nilai), total selisih, baris tanpa hitungan ditandai.
- Posting (Warehouse cabang itu / Superadmin): membuat mutasi `ADJUST` = fisik − qty sistem
  **saat posting**; bila ada mutasi sejak snapshot, tampil peringatan sebelum posting.
- **Cetak / PDF** lembar hitung (kosong, untuk dibawa ke rak) dan berita acara hasil (dengan
  selisih + tanda tangan petugas & kepala gudang), memakai `PrintSheet` + kop perusahaan.

## Kontrak untuk modul lain
```
POST /warehouse/movements   { type, branchId, store, date?, refType?, refNumber?, counterparty?,
                              note?, lines: [{ partId, qty, unitCost? }] }
                            → 201 Movement[] | 409 insufficient_stock | 422
GET  /inventory/stock?partId=&branchId=&store=   → saldo (dipakai Quotation "Ready/Indent", MRP)
```
Semua mutasi dari Sales/Purchase/PPIC nanti lewat endpoint yang sama, jadi aturan nilai & stok
minus hanya ditulis sekali.

## Endpoint
```
GET  /inventory/items?q=&branchId=&store=&categoryId=&belowMin=&page=&pageSize=&sort=
     → InventoryItem[] (part + saldo per cabang × store, ringkas)
GET  /inventory/items/{partId}                 → detail + saldo lengkap
GET  /inventory/summary?branchId=              → kartu KPI
GET  /inventory/stock?partId=&branchId=&store= → Balance[]
GET  /warehouse/movements?partId=&branchId=&type=&store=&from=&to=&page=…  → Movement[]
POST /warehouse/movements                      → lihat di atas
GET  /warehouse/transfers?direction=in|out&status=…   GET /warehouse/transfers/{id}
POST /warehouse/transfers                      → 201 (Requested)
POST /warehouse/transfers/{id}/approve | receive | cancel {reason}
GET  /warehouse/opnames  GET /warehouse/opnames/{id}
POST /warehouse/opnames {branchId, store, categoryId?, locationId?}  → 201 (Draft + snapshot)
PUT  /warehouse/opnames/{id}/counts  [{partId, countedQty, note}]
POST /warehouse/opnames/{id}/start | review | post | cancel
```

## Seed demo
- Saldo awal (`OPENING`) untuk part aktif: Jakarta penuh, Surabaya & Medan sebagian;
  ±10 part sengaja di bawah minimum, beberapa nol (supaya Quotation nanti menampilkan "Indent").
- Riwayat 90 hari: pembelian, pengeluaran ke customer, pengambilan produksi, 2–3 transfer
  selesai, 1 transfer In Transit Jakarta → Surabaya, 1 Requested Medan ← Jakarta.
- FG/WIP Jakarta: 4–6 item produk jadi (kategori baru **Produk Jadi** di referensi).
- 1 opname Posted (Surabaya, bulan lalu) dan 1 opname Counting (Medan).

## Di luar cakupan
- Layar tugas modul lain: picking surat jalan (005), goods receipt (009), bon pengambilan &
  bon simpan (007/008) — mereka memanggil `POST /warehouse/movements`.
- Draft AR/AP (010), notifikasi email & pusat notifikasi (011), stok per lokasi/rak
  (lokasi hanya filter opname), lot/serial number, multi-satuan konversi.

## Kriteria selesai
- [x] Inventory menampilkan qty per cabang & store, nilai, dan tanda di bawah minimum
- [x] Detail part menampilkan saldo + riwayat lengkap; harga Inventory berubah sesuai rumus setelah barang masuk dari supplier
- [x] Barang keluar melebihi stok ditolak 409 dengan pesan jelas
- [x] Transfer: request → approve (asal berkurang) → terima (tujuan bertambah); batal mengembalikan stok
- [x] Gudang Surabaya tidak bisa approve transfer milik Jakarta (403)
- [x] Opname: buat → hitung → review selisih → posting menghasilkan ADJUST; lembar & berita acara bisa dicetak
- [x] Barang masuk dari supplier di Surabaya/Medan ditolak (pembelian hanya lewat pusat)
- [x] Semua teks en + id; `pnpm check` lolos

## Keputusan (2026-10-05)
- Satu harga untuk semua cabang: harga Inventory perusahaan, tanpa rata-rata per cabang; jadi
  patokan untuk barang yang dijual / di-invoice. Qty terpisah per cabang.
- Purchasing & Accounting hanya di pusat; semua permintaan & pembelian lewat pusat, cabang diisi
  lewat transfer.
- Transfer: stok asal berkurang saat Approve, tujuan bertambah saat Received.
- Opname tanpa bekukan gudang; selisih terhadap qty saat posting + peringatan.
- Layar tugas gudang dibangun bersama modul pemiliknya. Tidak ada stok per lokasi/rak.
