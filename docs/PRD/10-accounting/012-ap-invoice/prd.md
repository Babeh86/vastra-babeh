# PRD â€” 012 AP: Menunggu Invoice â†’ Posted

Status: **Selesai**

Modul: 10-accounting Â· Rujukan: [PRD induk Â§4.10](../../../PRD.md) Â· Revisi dari: [PRD Accounting 010](../010-accounting/prd.md) Â· Terkait: [PRD Purchase 012](../../09-purchase/012-persetujuan-penerimaan/prd.md), [PRD Warehouse 012](../../04-warehouse/012-penerimaan-gudang/prd.md)

## Tujuan
Hutang (AP) dibuat saat barang diterima dan disetujui, tetapi belum diakui sampai Accounting mencatat
nomor dan tanggal invoice supplier. Dengan begitu AP tidak diakui sebelum ada dasar tagihan dari vendor.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan (cabang / milik sendiri / semua) |
|---|---|---|
| Accounting (pusat) | Menerima draft AP, mencatat nomor & tanggal invoice supplier, memposting AP | AP semua |
| Purchasing | Melihat status AP dari PO-nya | Pusat |
| Superadmin | Semua | Semua |

## Alur
```
GR disetujui Purchasing â†’ draft AP "Menunggu Invoice" (qty baik Ã— harga PO)
  â†’ Accounting mencatat nomor & tanggal invoice supplier
  â†’ AP "Posted" (diakui)
  â†’ pembayaran (Partially Paid â†’ Paid / Overdue) â€” seperti PRD 010
```
- **AP**: Menunggu Invoice â†’ Posted â†’ Partially Paid â†’ Paid / Overdue / Void.

## Fitur
- **Daftar AP**: filter status, termasuk *Menunggu Invoice*. Tiap draft menampilkan PO, GR yang
  disetujui, vendor, dan nominal.
- **Catat invoice supplier**: mengisi nomor invoice dan tanggal invoice, lalu memposting AP.
  Tidak ada upload file invoice (di luar cakupan).
- **Tampilan nominal**: nilai draft dihitung dari qty baik yang disetujui Ã— harga PO, ditambah PPN
  dan dikurangi diskon, dengan termin PO.

## Aturan bisnis
- Draft AP dibuat otomatis saat GR disetujui; satu GR menghasilkan satu draft AP.
- Jatuh tempo belum ada selama *Menunggu invoice*. Saat invoice dicatat, jatuh tempo = tanggal invoice +
  termin PO (hari).
- AP **tidak bisa diposting** sebelum nomor dan tanggal invoice supplier diisi (keduanya wajib).
- Status *Menunggu Invoice* tidak dihitung sebagai hutang yang diakui (tidak masuk total AP
  yang diakui dan tidak masuk jatuh tempo).
- Setelah Posted, nomor dan tanggal invoice tidak bisa diubah (koreksi lewat Void dengan alasan, bila
  belum ada pembayaran).
- Total AP dari satu PO tidak boleh melebihi nilai PO yang diterima baik.
- Semua perubahan tercatat (siapa, kapan, apa).

## Hubungan dengan modul lain
- **Masuk**: GR disetujui dari Purchasing (009 revisi 012); harga dan termin dari PO (009); master vendor (002).
- **Keluar**: status AP ke Purchase (009) untuk tampilan status pembayaran; AP dan status pembayaran
  ke Dashboard (011).

## Di luar cakupan
- Upload PDF invoice, e-signature, payment gateway, OCR (sesuai batasan intent).
- Jurnal, pajak, dan e-faktur (seperti PRD 010).
## Pertanyaan terbuka
- Tidak ada.

## Keputusan
- 2026-10-28: Draft AP dibuat saat GR disetujui Purchasing, status *Menunggu Invoice*.
- 2026-10-28: AP diakui (Posted) hanya setelah nomor & tanggal invoice supplier dicatat.
- 2026-10-28: Revisi dari 010: AP tidak lagi dibuat dari Close Order PO, tetapi dari GR yang disetujui.
- 2026-10-28: Tanpa upload file invoice; cukup nomor dan tanggal.
- 2026-10-28: Satu draft AP per GR (bukan digabung per PO). PRD disetujui pengguna.
- 2026-10-28: Jatuh tempo AP = tanggal invoice supplier + termin pembayaran PO. Dihitung saat invoice dicatat
  (AP berubah dari Menunggu invoice menjadi Diposting), bukan dari tanggal GR atau tanggal tutup PO.
