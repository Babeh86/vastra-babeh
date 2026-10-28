# Spec — 009 Purchase · Terminal Penawaran Vendor

Status: **Disetujui** · Branch: `dev/009-purchase-terminal-penawaran` · Rujukan: [issue.md](issue.md) · [prd.md](prd.md) §4.9

## Tujuan
Purchasing punya satu tempat menampung semua penawaran vendor per judul permintaan, menerima PDF
lewat tautan tanpa login, membaca & merangkumnya, meminta negosiasi putaran berikutnya, lalu membuat
PO dari penawaran yang dipilih.

## Cakupan

### A. Terminal penawaran (internal)
Halaman **`/purchase/quotes`** — daftar permintaan yang sedang mencari penawaran, satu baris per
judul permintaan:
- Kolom: nomor & judul permintaan, asal (PPIC/cabang/manual), jumlah penawaran masuk, putaran
  (Penawaran awal / Negosiasi N), tanggal tutup link, status.
- Kartu ringkas (klik = filter): Menunggu penawaran · Penawaran masuk · Negosiasi · Siap buat PO ·
  PO terbit.
- Klik baris → **detail terminal**.

Detail terminal **`/purchase/quotes/:requestId`**:
- Header: permintaan, tujuan kirim, kebutuhan (baris item + qty), status.
- **Link vendor**: tombol *Buat link* (putaran aktif), *Salin link*, *Tutup link*, dan tanggal
  kedaluwarsa. Link lama otomatis ditutup saat negosiasi diminta.
- **Tabel penawaran masuk**: vendor, file PDF, total, lead time, termin, selisih vs termurah, badge
  *Termurah* / *Tercepat*, dan tombol **Lihat PDF**, **Pilih & buat PO**.
- **Rangkuman**: total per vendor, selisih nominal & %, lead time, termin; **kesimpulan otomatis**
  (vendor termurah, tercepat, kombinasi terbaik) yang bisa **diedit** Purchasing lalu disimpan.
- **Minta negosiasi**: wajib ada ≥1 penawaran; menutup link aktif, membuat putaran baru + link baru,
  menambah riwayat putaran.

### B. Halaman vendor (tanpa login)
**`/vendor/quote/:token`** — di luar layout aplikasi:
- Menampilkan judul permintaan, daftar item + qty (tanpa harga vendor lain), batas waktu link.
- Vendor memilih/mengetik nama perusahaannya, lalu upload **PDF**.
- Setelah upload: vendor mengisi **total penawaran, lead time (hari), termin (hari)** — ini yang
  disimpan sebagai hasil "pembacaan PDF" (simulasi) dan bisa dikoreksi Purchasing.
- Vendor boleh mengirim ulang selama link masih terbuka; kirim ulang menimpa penawaran sebelumnya
  pada putaran yang sama.
- Link kedaluwarsa/ditutup → halaman menampilkan pesan tidak berlaku.

### C. Pembuatan PO
- Dari tabel penawaran, **Pilih & buat PO** membuat PO untuk vendor tersebut: baris & qty dari
  permintaan, harga satuan dari penawaran, status **`created`**, lalu mengikuti alur approval
  (Created → Waiting Approval → Approved → Sent).
- Satu permintaan hanya boleh punya satu PO aktif; setelah PO dibuat, permintaan berstatus `done`
  dan terminal menampilkan PO terkait.

### D. Izin
- Purchasing: `purchase.request.write` (link, negosiasi, koreksi kesimpulan, buat PO).
- Approval PO tetap `purchase.order.approve` (Purchasing Manager/Superadmin).
- Vendor: tanpa akun — hanya memegang token link.

## Endpoint
```
GET  /purchase/quote-requests?status=&q=       → QuoteRequest[]      (terminal)
GET  /purchase/quote-requests/{requestId}      → QuoteRequestDetail  (+ penawaran, putaran, kesimpulan)
POST /purchase/quote-requests/{requestId}/link        → link aktif (token, url, expiresAt)
POST /purchase/quote-requests/{requestId}/link/close  → menutup link aktif
PUT  /purchase/quote-requests/{requestId}/conclusion  { conclusion } → menyimpan kesimpulan
POST /purchase/quote-requests/{requestId}/negotiate   → putaran baru + link baru
POST /purchase/quote-requests/{requestId}/orders { quoteId } → PO baru (created)

GET  /public/quotes/{token}                    → { request, round, expiresAt, items[] }
POST /public/quotes/{token}/submissions        { vendorName, fileName, size, total, leadTimeDays, paymentTermDays } → 201
```

`QuoteRequest` = `{ requestId, number, title, originLabel, destinationLabel, quotes, round, status,
linkActive, expiresAt, poNumber? }`. Setiap penawaran menyimpan `round` sehingga riwayat putaran
terlihat.

## Di luar cakupan
OCR PDF sungguhan, email otomatis, link unik per vendor, split PO multi-vendor, e-signature.

## Kriteria selesai
- [ ] Purchasing bisa membuat link, menyalinnya, dan menutupnya; link kedaluwarsa tidak bisa dipakai.
- [ ] Vendor bisa upload PDF tanpa login dan penawarannya masuk ke terminal pada putaran aktif.
- [ ] Tabel perbandingan + kesimpulan otomatis muncul; kesimpulan bisa diedit & tersimpan.
- [ ] Minta negosiasi menutup link lama, membuat link baru, dan menandai putaran berikutnya.
- [ ] Memilih penawaran membuat PO berisi vendor/baris/harga yang benar dan masuk alur approval.
- [ ] Data contoh penawaran (beberapa vendor, beberapa putaran) dan PO tersedia.
- [ ] Semua kartu & baris di halaman pembelian dapat diklik; teks en + id; `pnpm check` lolos.
