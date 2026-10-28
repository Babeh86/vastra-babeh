# Issue — 009 Purchase · Terminal Penawaran Vendor

Status: **Draft** · Modul: 09-purchase · Rujukan: [prd.md](prd.md)

## Ringkasan
PRD §4.9 sudah menetapkan alur "vendor melampirkan PDF lewat tautan tanpa login → sistem membaca →
perbandingan & saran → negosiasi → PO", tetapi di kode **belum ada satu pun bagian itu**. Penawaran
vendor saat ini hanya data seed (`VendorQuote`) yang menempel pada Purchase Request; tidak ada link
publik, tidak ada upload, tidak ada rangkuman, dan tidak ada pembuatan PO dari penawaran.

## Kondisi saat ini (terverifikasi di kode)

| Bagian | Kondisi | Bukti |
|---|---|---|
| Purchase Request | Daftar + detail; baris dari PPIC/cabang/manual | `PurchaseRequestsPage`, `PurchaseRequestPage` |
| Penawaran vendor | Seed: `unitPrice`, `leadTimeDays`, `paymentTermDays`, `isCheapest`, `isFastest` | `VendorQuote`, `buildPurchaseSeed()` |
| Riwayat harga | Seed 4 titik per part | `buildPriceHistory()` |
| Link vendor | **Belum ada** | — |
| Upload PDF tanpa login | **Belum ada** | — |
| Rangkuman/kesimpulan otomatis | **Belum ada** (tidak ada narasi/saran) | — |
| Negosiasi | **Belum ada** (status `negotiation` hanya label) | `REQUEST_STATUSES` |
| Buat PO | **Belum ada endpoint**; PO hanya dari seed | `purchase.mock.ts` |

## Gap
1. **Terminal penawaran** — belum ada layar yang menampung semua penawaran masuk per judul permintaan.
2. **Link publik** — belum ada token/link yang bisa dibagikan, masa berlaku, dan penutupan.
3. **Halaman vendor** — belum ada halaman tanpa login untuk melihat rincian item & upload PDF.
4. **Rangkuman** — belum ada tabel perbandingan (total, lead time, termin, selisih vs termurah) dan
   kesimpulan otomatis yang bisa dikoreksi.
5. **Negosiasi putaran** — belum ada mekanisme menutup link lama, membuat link baru, dan menyimpan
   riwayat putaran.
6. **Pembuatan PO dari penawaran** — belum ada aksi memilih satu PDF acuan lalu membuat PO
   (vendor, baris, qty, harga) yang masuk alur approval.

## Keputusan interview

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Pembacaan PDF | **Simulasi** (angka dari vendor/koreksi Purchasing), bukan OCR |
| 2 | Rangkuman | **Tabel perbandingan + kesimpulan editable** |
| 3 | Negosiasi | **Multi-putaran**, tiap putaran link baru |
| 4 | Halaman vendor | **Rincian item + upload PDF** (harga vendor lain tetap rahasia) |
| 5 | Buat PO | **Satu vendor → satu PO**, lanjut approval normal |
| 6 | Link | **Satu link per permintaan** (vendor memilih nama perusahaannya) |
| 7 | Masa berlaku | **Kedaluwarsa + tombol tutup manual** |

**Intent (disetujui):** Purchasing/Purchase Manager/Superadmin punya **terminal penawaran** yang
menampung semua penawaran masuk per judul permintaan, dengan **link publik per permintaan** (vendor
upload PDF tanpa login), **rangkuman + kesimpulan** yang bisa dikoreksi, **negosiasi multi-putaran**
lewat link baru (link lama ditutup), lalu **memilih satu PDF acuan dan membuat satu PO** untuk vendor
tersebut, yang masuk alur approval seperti sekarang.

**Di luar scope:** OCR/parser PDF sungguhan, email otomatis ke vendor, link unik per vendor,
split PO multi-vendor, tanda tangan digital.

## Dampak modul lain
- **Purchasing/PPIC**: Purchase Request dari MRP & cabang masuk terminal yang sama.
- **Warehouse**: PO hasil terminal diterima seperti biasa (Goods Receipt).
- **Accounting**: AP terbentuk saat PO ditutup (tidak berubah).

## Non-goals
Integrasi email/WhatsApp gateway, e-signature, dan penyimpanan file di object storage sungguhan
(prototipe menyimpan metadata file saja).

## Keputusan interview (rilis Pembacaan PDF Otomatis)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Cara sistem membaca | **Simulasi deterministik** dari nama file + data permintaan |
| 2 | File asli | **Disimpan sebagai data URL** agar Purchasing bisa membuka PDF vendor |
| 3 | Koreksi vendor | **Koreksi sebelum kirim** (lihat hasil baca, betulkan, lalu kirim) |
| 4 | Koreksi Purchasing | **Edit per item** + jejak siapa & kapan |
| 5 | Harga per item | **Diturunkan dari total** yang terbaca agar konsisten |

**Intent (disetujui):** Vendor cukup mengunggah PDF di link; sistem membaca PDF secara otomatis menjadi
rincian harga per item, total, lead time, dan termin. Vendor boleh mengoreksi hasil baca sebelum
mengirim, dan Purchasing boleh mengoreksi per item di terminal (berjejak). Purchasing dapat membuka
PDF asli yang dikirim vendor.

**Di luar scope:** OCR/LLM sungguhan, validasi tanda tangan digital, object storage.