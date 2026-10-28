# Spec â€” 012 AP: Menunggu Invoice â†’ Posted

Status: **Selesai**

Turunan dari [prd.md](prd.md). Lintas modul: lihat [spec Purchase 012](../../09-purchase/012-persetujuan-penerimaan/spec.md).

## Yang dibangun
1. **Draft AP otomatis** dari setiap GR yang disetujui Purchasing. Status awal `awaiting_invoice` ("Menunggu invoice").
2. **Catat invoice**: Accounting mengisi **nomor** dan **tanggal** invoice supplier, lalu AP menjadi `posted` (diakui). Tidak ada upload file.
3. Daftar AP menampilkan aksi *Catat invoice* untuk status `awaiting_invoice`.
4. Ringkasan **Hutang (AP)** hanya menghitung AP yang sudah `posted` (dan status pembayaran lanjutan). `awaiting_invoice` tidak dihitung.

## Perilaku
- Nomor dan tanggal invoice wajib; tanggal tidak boleh sebelum tanggal GR.
- Jatuh tempo = tanggal invoice + termin PO (hari). Termin disalin dari PO ke AP saat draft dibuat.
- Sebelum invoice dicatat, jatuh tempo kosong (tampil "â€”").
- Setelah `posted`, nomor dan tanggal tidak bisa diubah. (Koreksi lewat Void belum dibangun di tahap ini; dicatat di luar cakupan.)
- AP lama dari seed (PO ditutup) tetap berstatus seperti sekarang; hanya AP baru dari GR yang memakai alur ini.
- Pembayaran AP tidak diubah.

## Kriteria selesai
- Approve GR (Purchasing) â†’ AP baru *Menunggu invoice* muncul; total AP di ringkasan belum berubah.
- Catat invoice dengan nomor & tanggal â†’ status *Diposting*; total AP di ringkasan naik.
- Nomor atau tanggal kosong â†’ 422 dengan `fieldErrors`.
- Tanggal invoice sebelum tanggal GR â†’ 422.

## Di luar cakupan
Upload PDF invoice, OCR, e-signature, payment gateway, Void dengan alasan, jurnal dan pajak.
