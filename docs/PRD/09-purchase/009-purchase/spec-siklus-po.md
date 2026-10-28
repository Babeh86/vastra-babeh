# Spec — 009 Purchase · Rilis Siklus PO

Status: **Disetujui** · Branch: `dev/009-purchase-siklus-po` · Rujukan: [issue-pembelian.md](issue-pembelian.md)

## Tujuan
PO dapat **dikirim ke vendor**, **dicetak** sebagai surat resmi, lalu **ditutup** — dan saat ditutup
terbentuk **draft AP** ke vendor. Menutup rantai pembelian dari permintaan sampai tagihan.

## Cakupan

### A. Data vendor pada PO
- Saat PO dibuat (dari terminal penawaran), **salin dari master Supplier**: alamat, kontak (nama/telepon/email),
  termin pembayaran, dan hitung **jatuh tempo** = tanggal PO + termin.
- Data tersalin disimpan di PO, sehingga cetak ulang tidak berubah bila master diperbarui.

### B. Kirim ke vendor
- Tombol **Kirim ke vendor** untuk PO berstatus `created`/`approved` → status `sent`, mencatat
  `sentAt` & `sentBy`.
- PO berstatus `sent` boleh dicetak ulang; tidak boleh dikirim dua kali (409).

### C. Cetak surat PO
- `PrintPreview` + komponen `PurchaseOrderPrint` berisi: kop perusahaan (nama, alamat, kontak, NPWP),
  nomor PO & tanggal, **vendor** (nama, alamat, kontak), **tujuan kirim**, tabel item (kode, nama,
  qty, satuan, harga, jumlah), **total**, **termin & jatuh tempo**, catatan, dan kolom tanda tangan
  (Purchasing & vendor).

### D. Tutup PO + draft AP
- Tombol **Tutup PO** aktif bila PO `sent`/`partial`/`approved`/`received`.
- Bila **semua baris diterima penuh** → boleh tutup tanpa alasan.
- Bila **belum penuh** → wajib mengisi **alasan tutup-sisa** (mis. vendor tidak sanggup mengirim sisa).
- Saat ditutup: status `closed`, catat `closedAt`/`closedBy` (+ alasan bila ada), dan **buat draft AP**
  di Accounting sebesar **nilai yang diterima** (qty diterima × harga satuan); idempotent per PO.

### E. Tampilan
- Detail PO (`/purchase/orders/:id`) memuat: info vendor & termin, status, baris, ringkasan
  diterima/sisa, dan tombol aksi (Setujui, Kirim ke vendor, Tutup, Cetak).
- Daftar PO: klik baris → detail; kartu ringkas bisa diklik.

## Endpoint
```
POST /purchase/orders/{id}/send    → PurchaseOrder (sent) | 409
POST /purchase/orders/{id}/close   { reason? } → PurchaseOrder (closed) + draft AP | 422 bila belum penuh & tanpa alasan
GET  /purchase/orders/{id}         → PurchaseOrder (+ vendor info tersalin)
```

## Izin
- `purchase.order.write` untuk kirim & tutup; `purchase.order.approve` untuk approval.
- AP draft dibuat otomatis di modul Accounting (tanpa aksi tambahan).

## Di luar cakupan
Email otomatis, portal vendor, e-signature, OCR sungguhan, multi-currency.

## Kriteria selesai
- [ ] PO menyimpan alamat/kontak/termin vendor + jatuh tempo.
- [ ] Kirim ke vendor mengubah status menjadi `sent` dengan jejak siapa & kapan; kirim ulang ditolak.
- [ ] Surat PO bisa dicetak lengkap dari detail PO.
- [ ] Tutup PO tanpa penerimaan penuh wajib alasan; bila penuh boleh langsung.
- [ ] Draft AP terbentuk sekali per PO saat ditutup.
- [ ] Teks en + id; `pnpm check` lolos.
