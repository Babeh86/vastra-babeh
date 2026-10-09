# PRD — 010 Accounting

Status: **Disetujui**

Modul: 10-accounting · Rujukan: [PRD induk §4.10](../../../PRD.md)

## Tujuan
Accounting memastikan setiap barang yang dikirim **tertagih** dan setiap barang yang dibeli **terbayar
tepat waktu**: piutang (AR) dari pengiriman ke customer, hutang (AP) dari pembelian, pencatatan
pembayaran, pengingat jatuh tempo, reimbursement karyawan, dan **Laporan Besar** berisi uang masuk,
uang keluar, penjualan, HPP, dan laba. Ini bukan pembukuan penuh (tanpa jurnal, neraca, pajak).

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Accounting (tiap cabang) | AR cabangnya: membuat & mengirim invoice, mencatat pembayaran customer, mengirim reminder; membayar reimbursement; melihat laporan cabangnya | Cabang sendiri |
| Accounting pusat (Jakarta) | = Accounting cabang + **melihat dan mengendalikan AR semua cabang** (bisa mengubah, mengirim, mencatat pembayaran, Void) + **AP seluruh perusahaan** + laporan semua cabang | AR semua cabang, AP semua |
| Sales / Sales Manager | Melihat status invoice & piutang dokumen penjualannya (Customer 360) | Sesuai cakupan Sales |
| Purchasing | Melihat status pembayaran AP dari PO-nya | Pusat |
| Manager modul | Menyetujui reimbursement anak buahnya | Modulnya |
| Semua peran | Mengajukan reimbursement | Milik sendiri |
| Superadmin | Semua; menyetujui reimbursement peran yang tidak punya manager | Semua |

## Alur
```
AR  Surat Jalan "Diterima" → draft invoice otomatis (item & harga terkunci dari SO)
      → Accounting cek tanggal/catatan → Kirim (mailto + PDF) → Sent
      → pembayaran customer dicatat (boleh cicil) → Partially Paid → Paid
      → lewat jatuh tempo belum lunas → Overdue (reminder otomatis + manual)

AP  PO "Closed" (Purchase) → draft tagihan vendor otomatis (qty diterima × harga PO)
      → Accounting pusat mencocokkan dengan tagihan vendor → Posted
      → pembayaran ke vendor dicatat (boleh cicil) → Partially Paid → Paid / Overdue

Reimbursement  Ajukan (foto bukti) → atasan menyetujui/menolak → Accounting cabang membayar → Paid
```
- **Invoice (AR)**: Draft → Sent → Partially Paid → Paid / Overdue / Void.
- **Tagihan vendor (AP)**: Draft → Posted → Partially Paid → Paid / Overdue / Void.
- **Reimbursement**: Submitted → Approved → Paid / Rejected.

## Fitur
- **Daftar AR**: invoice per customer dengan status, jatuh tempo, sisa tagihan, umur piutang
  (belum jatuh tempo, 1–30, 31–60, 61–90, >90 hari). Filter & urut per customer, status, jatuh tempo.
- **Invoice**: dibuat otomatis dari Surat Jalan yang diterima; item, qty, harga, diskon, PPN mengikuti
  SO dan **terkunci**. Yang boleh diubah: tanggal invoice, catatan, rekening tujuan. Termin dari SO.
  Cetak/PDF dengan kop perusahaan dan rekening bank.
- **Invoice DP** (jalur Engineering): invoice uang muka sebesar % dari SO, bisa dibuat setelah SO
  dikonfirmasi; nilainya otomatis dipotong di invoice pelunasan.
- **Nota kredit**: dibuat otomatis dari Sales Return atas barang yang sudah di-invoice; mengurangi sisa
  piutang invoice terkait.
- **Daftar AP**: tagihan vendor dari PO yang ditutup, dengan nomor tagihan vendor, jatuh tempo, sisa.
- **Pembayaran**: catat tanggal, nominal, metode (transfer/tunai/giro), rekening (daftar rekening per
  cabang di Settings), bukti; boleh cicil;
  riwayat pembayaran per dokumen. Pembayaran tidak boleh melebihi sisa tagihan.
- **Reminder**: otomatis sesuai interval di Settings (H-7, H-3, H-0, H+…) tercatat di log; **tombol
  reminder manual** membuka email berisi ringkasan dan tautan PDF tagihan.
- **Timeline jatuh tempo**: kalender/garis waktu pembayaran terdekat dan rekap per bulan, AR vs AP.
- **Reimbursement**: pengajuan (tanggal, kategori, nominal, foto bukti, catatan), approval atasan,
  pembayaran oleh Accounting cabang pengaju. Kategori dan **batas nominal per kategori** diatur di
  Settings.
- **Laporan Besar** (filter bulan/tahun/cabang): uang masuk (AR dibayar), uang keluar (AP dibayar +
  reimbursement), penjualan, HPP, laba kotor, laba, serta **laba per dokumen/item** (harga jual − HPP
  atau harga jual − harga Inventory). Grafik tren garis + tabel; ekspor PDF/CSV.
  Bisa dibuka sampai ke dokumen asal.

## Aturan bisnis
- Satu Surat Jalan yang diterima = satu draft invoice; pengiriman parsial menghasilkan beberapa invoice
  untuk satu SO. Total semua invoice satu SO tidak boleh melebihi nilai SO.
- Invoice hanya bisa diubah/dihapus selama Draft; setelah Sent hanya bisa **Void dengan alasan**
  (dan hanya bila belum ada pembayaran). SO berubah menjadi *Invoiced* saat semua invoice-nya terkirim
  dan *Closed* saat semuanya Paid.
- AR milik cabang SO dan dikerjakan Accounting cabang itu; **Accounting pusat melihat dan bisa
  mengendalikan AR semua cabang** (tercatat di audit). AP selalu milik Accounting pusat, walau barangnya
  diterima di gudang cabang.
- AP dibuat dari PO yang ditutup: qty yang diterima baik × harga PO, ditambah PPN dan dikurangi diskon
  PO; jatuh tempo = tanggal tutup PO + termin PO.
- Pembayaran AP tidak butuh approval; daftar "AP jatuh tempo minggu ini" menjadi pengingat.
- Overdue ditentukan otomatis setiap hari dari jatuh tempo dan sisa tagihan.
- Reimbursement: atasan = manager modul pengaju (Sales → Sales Manager cabangnya, Purchasing →
  Purchasing Manager, Engineering → Engineering Manager); peran tanpa manager → Superadmin. Pengaju
  tidak bisa menyetujui miliknya sendiri. Ditolak wajib alasan.
- **Laba kotor = harga jual − biaya barang**, per item lalu dijumlah:
  - jalur Customer (part dari stok): harga jual − **harga Inventory** saat barang keluar;
  - jalur Engineering: harga jual − **HPP**, memakai biaya aktual produksi (008); HPP estimasi
    Engineering (006) ditampilkan sebagai pembanding;
  - jasa dan baris custom tanpa stok: biaya 0 (seluruhnya laba kotor).
- Laba = laba kotor − reimbursement − overhead pabrik yang tidak terserap (dari 008).
- Reimbursement di atas batas nominal kategorinya ditolak sistem; batas 0 = tanpa batas.
- Accounting cabang hanya melihat dokumen cabangnya; Accounting pusat melihat AP dan laporan semua
  cabang. Semua perubahan tercatat (siapa, kapan, apa).

## Hubungan dengan modul lain
- **Masuk**: Surat Jalan diterima dan SO (005); retur penjualan (005); PO yang ditutup (009); biaya aktual
  produksi dan overhead tidak terserap (008); nilai stok keluar (003); customer, vendor, termin (002);
  interval reminder, kategori & batas reimbursement, rekening bank (Settings 002).
- **Keluar**: status Invoiced/Closed ke SO (005); status pembayaran AP ke Purchase (009); AR/AP aging dan
  arus kas ke Dashboard (011).

## Di luar cakupan
- Jurnal akuntansi, buku besar, neraca, laporan pajak & e-faktur, rekonsiliasi bank otomatis,
  multi-mata uang, payroll, anggaran.

## Keputusan
- 2026-10-09: PRD ditulis dari PRD induk §4.10 dan keputusan sebelumnya: Accounting per cabang,
  pembelian (dan AP) di pusat, invoice terkunci dari SO, draft otomatis dari SJ diterima / PO closed,
  bukan jurnal akuntansi penuh.
- 2026-10-09: AR dikerjakan Accounting tiap cabang; Accounting pusat melihat dan mengendalikan AR semua
  cabang.
- 2026-10-09: Laba kotor = harga jual − HPP (jalur Engineering) / harga jual − harga Inventory (jalur
  Customer), dihitung per item.
- 2026-10-09: Batas nominal reimbursement per kategori di Settings, masuk rilis pertama.
- 2026-10-09: Disetujui: invoice DP jalur Engineering (dipotong di pelunasan); nota kredit otomatis dari
  retur setelah invoice; rekening bank per cabang di Settings; pembayaran AP tanpa approval; kategori
  reimbursement default transport, makan, parkir & tol, ATK, lain-lain.
