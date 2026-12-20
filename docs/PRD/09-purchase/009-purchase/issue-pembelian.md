# Issue — 009 Purchase

Status: **Draft** · Modul: 09-purchase · Rujukan: [prd.md](prd.md) §4.9 · [issue terminal](issue.md)

## Ringkasan
Alur inti pembelian **sudah terpasang**: permintaan (PPIC/cabang/manual), **terminal penawaran** dengan
link publik tanpa login, **pembacaan PDF otomatis** + koreksi dua sisi, negosiasi multi-putaran,
pembuatan PO dari penawaran terpilih, approval PO, dan Goods Receipt di gudang tujuan. Sisa gap ada di
**setelah PO terbit** (pengiriman ke vendor, penutupan PO, tagihan) dan di **kelengkapan dokumen**.

## Kondisi saat ini (terverifikasi di kode)

| Bagian | Kondisi | Bukti |
|---|---|---|
| Purchase Request | Daftar + detail, baris dari PPIC/cabang/manual | `PurchaseRequestsPage`, `PurchaseRequestPage` |
| Terminal penawaran | Link per permintaan, tabel penawaran, perbandingan per item, riwayat harga | `QuoteTerminalPage`, `QuoteTerminalDetailPage` |
| Halaman vendor | Upload PDF tanpa login, hasil baca otomatis, koreksi vendor | `PublicQuotePage`, `POST /public/quotes/:token/read` |
| Pembacaan PDF | Simulasi deterministik (harga item diturunkan dari total) | `mocks/erp/quote-reader.ts` |
| Koreksi Purchasing | Edit per item + jejak `correctedBy/correctedAt` | `PUT /purchase/quote-submissions/{id}` |
| Negosiasi | Multi-putaran, link lama ditutup | `POST /purchase/quote-requests/{id}/negotiate` |
| Buat PO | Dari penawaran terpilih, status `created` | `POST /purchase/quote-requests/{id}/orders` |
| Approval PO | `POST /purchase/orders/{id}/approve` (Purchasing Manager) | `purchase.mock.ts` |
| Goods Receipt | Terima per PO di gudang tujuan, qty baik & reject | `POST /purchase/receipts`, `GoodsReceiptDialog` |
| Retur reject ke vendor | Buat dari GR, draft → kirim (stok reject −) | `VendorReturnsPage`, `vendor-return.mock.ts` |

## Gap yang masih ada

### P0 — alur setelah PO terbit
1. **Status PO tidak lengkap di UI.** `created` → `waiting_approval` → `approved` → `sent` ada di
   tipe, tetapi **tidak ada aksi mengirim PO ke vendor** (`sent`) dan tidak ada aksi **menutup PO**
   (`closed`). PO berhenti di `created/approved`.
2. **Kontak vendor & syarat pembelian belum di PO.** PO hanya punya nama vendor; tidak ada alamat,
   kontak, termin, dan tanggal jatuh tempo yang tercetak — padahal ini dokumen resmi ke vendor.
3. **PO belum bisa dicetak.** Belum ada surat PO (PDF/cetak) untuk dikirim vendor; terminal & GR sudah
   punya pola cetak yang bisa dipakai.
4. **Permintaan kurang/reject belum ada tindak lanjut.** Warehouse mencatat reject, tetapi Purchasing
   belum punya aksi "minta vendor ganti" (PRD menyebutnya) — saat ini hanya retur reject.

### P1 — kelengkapan & ketertelusuran
5. **Purchase Request belum bisa dibuat manual dari UI.** `origin: "manual"` ada di tipe, tetapi tidak
   ada tombol "Request baru" di halaman Permintaan.
6. **Tidak ada perbandingan penawaran pada Purchase Request lama.** Perbandingan hanya di terminal;
   detail request masih memakai `quotes` seed, bukan penawaran hasil terminal.
7. **Riwayat harga belum per vendor+part yang benar.** `priceHistory` seed hanya untuk part pertama,
   bukan untuk tiap part pada request.
8. **Tidak ada penanda "vendor terlambat".** `expectedDate` tidak dipakai untuk peringatan.
9. **Laporan pembelian** (PO per vendor, nilai pembelian per periode, vendor paling kompetitif) belum ada.

### P2 — lanjutan
10. OCR/parser PDF sungguhan, email otomatis ke vendor, e-signature PO, katalog harga vendor,
    pembelian langsung (tanpa RFQ), dan multi-currency.

## Sudah dibereskan (rilis sebelumnya)
Terminal penawaran · link publik + kedaluwarsa/tutup · pembacaan PDF otomatis + koreksi vendor &
purchasing · PDF asli tersimpan & bisa dibuka · negosiasi multi-putaran · buat PO dari penawaran ·
detail PO · Goods Receipt · retur reject ke vendor · semua kartu & baris bisa diklik.

## Dampak modul lain
- **Warehouse**: PO diterima & retur reject.
- **PPIC**: PR dari MRP, status pembelian.
- **Accounting**: AP terbentuk saat PO ditutup.
- **Master**: data vendor (kontak/termin) dipakai PO.

## Non-goals
Email gateway, e-signature, object storage, multi-currency.

## Keputusan interview (rilis Siklus PO)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Prioritas rilis | **Siklus PO: kirim + cetak + tutup** |
| 2 | Kirim ke vendor | **Aksi manual**, catat siapa & kapan (tanpa email/portal) |
| 3 | Syarat tutup | **Wajib diterima penuh**, atau tutup-sisa dengan alasan wajib |
| 4 | Isi surat PO | **Lengkap**: kop, vendor, item, total, termin & jatuh tempo, catatan, tanda tangan |
| 5 | Data vendor | **Disalin dari master Supplier saat PO dibuat** |
| 6 | AP | **Draft AP otomatis saat PO ditutup** (AP = hutang pembelian; AR tetap dari penjualan) |

**Intent (disetujui):** PO dapat **dikirim ke vendor** (status `sent`, tercatat siapa & kapan),
**dicetak** sebagai surat PO lengkap, lalu **ditutup** (`closed`); saat ditutup terbentuk **draft AP**
ke vendor di Accounting. Kirim bersifat penanda internal, data vendor disalin dari master saat PO
dibuat, dan AP berstatus draft (bukan langsung posted).

**Di luar scope:** email otomatis, portal vendor, e-signature, OCR sungguhan, multi-currency.