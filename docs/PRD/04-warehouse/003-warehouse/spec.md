# Spec — 003 Warehouse

Status: **Draft**

Branch: `dev/003-inventory-warehouse` · Rujukan: [PRD §4.4](../../../PRD.md)

## Tujuan
Gudang bisa melakukan barang masuk/keluar manual, transfer antar cabang, dan stock opname.
Semua perubahan saldo lewat satu pintu mutasi dengan aturan dari
[Inventory](../../03-inventory/003-inventory/spec.md).

## Aturan

**Pembelian hanya lewat pusat**
- Purchasing dan Accounting hanya ada di kantor pusat (Jakarta). Barang dari supplier hanya
  boleh masuk di cabang Jakarta (`PURCHASE_IN` / barang masuk manual dari supplier ditolak 422 di
  cabang lain).
- Cabang Surabaya & Medan mendapat barang lewat **transfer dari Jakarta** (atau cabang lain).
  Barang masuk manual di cabang hanya untuk asal "lainnya" (koreksi, temuan) dan memakai harga
  Inventory — tanpa input harga.

## Cakupan — layar

Di menu **"Gudang"**, setelah Inventory.

### A. Barang Masuk / Keluar — `/warehouse/movements` (P-02) · `warehouse.movement.write`
- Daftar semua mutasi (filter cabang, jenis, store, tanggal, part); klik baris → dokumen sumber
  atau detail part.
- Tombol **Barang masuk** / **Barang keluar** → form: cabang (terkunci ke cabang user kecuali
  Superadmin), store, tujuan/asal (customer, supplier, produksi, lainnya + nama), tanggal,
  baris part (part, qty, harga — harga hanya diisi untuk masuk dari supplier di Jakarta; selain itu
  otomatis harga Inventory),
  catatan. Nomor dari penomoran baru `stockMovement`.
- Keluar ke customer / masuk dari supplier ditandai `counterparty`, jadi Accounting (010) bisa
  membaca dan membuat draft AR/AP dari mutasi ini.

### B. Transfer stok — `/warehouse/transfers` (P-02 + detail modal) · `warehouse.transfer.write`
- *Status*: **Requested → Approved (In Transit) → Received**, atau **Cancelled** (wajib alasan,
  hanya sebelum Received).
- Dibuat oleh cabang **peminta** (dari tombol Minta transfer di detail part atau tombol Transfer baru):
  cabang asal, cabang tujuan, baris part + qty, catatan.
- **Approve** oleh gudang cabang asal → stok asal berkurang (`TRANSFER_OUT`), status In Transit.
- **Terima** oleh gudang cabang tujuan → stok tujuan bertambah (`TRANSFER_IN`).
- **Batal** setelah Approve → stok dikembalikan ke asal (`TRANSFER_IN` balik ke asal).
- Tab: **Masuk ke cabang saya · Keluar dari cabang saya · Semua**; angka di tab = yang menunggu aksi.
- Gudang hanya boleh aksi untuk cabangnya sendiri (server menolak 403), Superadmin semua.

### C. Stock opname — `/warehouse/opname` + `/warehouse/opname/:id` (P-02 + P-04)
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
```
Semua mutasi dari Sales/Purchase/PPIC nanti lewat endpoint yang sama, jadi aturan nilai & stok
minus hanya ditulis sekali.

## Endpoint
```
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
- 2–3 transfer selesai, 1 transfer In Transit Jakarta → Surabaya, 1 Requested Medan ← Jakarta.
- 1 opname Posted (Surabaya, bulan lalu) dan 1 opname Counting (Medan).

## Di luar cakupan
- Layar tugas modul lain: picking surat jalan (005), goods receipt (009), bon pengambilan &
  bon simpan (007/008) — mereka memanggil `POST /warehouse/movements`.
- Notifikasi request transfer (011), stok per lokasi/rak (lokasi hanya filter opname).

## Kriteria selesai
- [x] Barang masuk/keluar manual tercatat sebagai mutasi dan mengubah saldo
- [x] Transfer: request → approve (asal berkurang) → terima (tujuan bertambah); batal mengembalikan stok
- [x] Gudang Surabaya tidak bisa approve transfer milik Jakarta (403)
- [x] Opname: buat → hitung → review selisih → posting menghasilkan ADJUST; lembar & berita acara bisa dicetak
- [x] Barang masuk dari supplier di Surabaya/Medan ditolak (pembelian hanya lewat pusat)
- [x] Semua teks en + id; `pnpm check` lolos

## Keputusan (2026-10-05)
- Purchasing & Accounting hanya di pusat; semua permintaan & pembelian lewat pusat, cabang diisi
  lewat transfer.
- Transfer: stok asal berkurang saat Approve, tujuan bertambah saat Received.
- Opname tanpa bekukan gudang; selisih terhadap qty saat posting + peringatan.
- Layar tugas gudang dibangun bersama modul pemiliknya.
