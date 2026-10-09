# PRD — 010 Accounting

Status: **Draft**

Modul: 10-accounting · Rujukan: [PRD induk §4.10](../../../PRD.md)

## Tujuan
Accounting memastikan setiap barang yang dikirim **tertagih** dan setiap barang yang dibeli **terbayar
tepat waktu**: piutang (AR) dari pengiriman ke customer, hutang (AP) dari pembelian, pencatatan
pembayaran, pengingat jatuh tempo, reimbursement karyawan, dan **Laporan Besar** berisi uang masuk,
uang keluar, penjualan, HPP, dan laba. Ini bukan pembukuan penuh (tanpa jurnal, neraca, pajak).

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Accounting (tiap cabang) | Membuat & mengirim invoice, mencatat pembayaran customer, mengirim reminder, membayar reimbursement, melihat laporan | Cabang sendiri |
| Accounting pusat (Jakarta) | = Accounting cabang + **AP seluruh perusahaan** (pembelian hanya di pusat) dan laporan semua cabang | AR Jakarta, AP semua |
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
- **Daftar AP**: tagihan vendor dari PO yang ditutup, dengan nomor tagihan vendor, jatuh tempo, sisa.
- **Pembayaran**: catat tanggal, nominal, metode (transfer/tunai/giro), rekening, bukti; boleh cicil;
  riwayat pembayaran per dokumen. Pembayaran tidak boleh melebihi sisa tagihan.
- **Reminder**: otomatis sesuai interval di Settings (H-7, H-3, H-0, H+…) tercatat di log; **tombol
  reminder manual** membuka email berisi ringkasan dan tautan PDF tagihan.
- **Timeline jatuh tempo**: kalender/garis waktu pembayaran terdekat dan rekap per bulan, AR vs AP.
- **Reimbursement**: pengajuan (tanggal, kategori, nominal, foto bukti, catatan), approval atasan,
  pembayaran oleh Accounting cabang pengaju. Kategori dari Settings.
- **Laporan Besar** (filter bulan/tahun/cabang): uang masuk (AR dibayar), uang keluar (AP dibayar +
  reimbursement), penjualan, HPP, laba kotor, laba. Grafik tren garis + tabel; ekspor PDF/CSV.
  Bisa dibuka sampai ke dokumen asal.

## Aturan bisnis
- Satu Surat Jalan yang diterima = satu draft invoice; pengiriman parsial menghasilkan beberapa invoice
  untuk satu SO. Total semua invoice satu SO tidak boleh melebihi nilai SO.
- Invoice hanya bisa diubah/dihapus selama Draft; setelah Sent hanya bisa **Void dengan alasan**
  (dan hanya bila belum ada pembayaran). SO berubah menjadi *Invoiced* saat semua invoice-nya terkirim
  dan *Closed* saat semuanya Paid.
- AR milik cabang SO; AP selalu milik Accounting pusat, walau barangnya diterima di gudang cabang.
- AP dibuat dari PO yang ditutup: qty yang diterima baik × harga PO, ditambah PPN dan dikurangi diskon
  PO; jatuh tempo = tanggal tutup PO + termin PO.
- Overdue ditentukan otomatis setiap hari dari jatuh tempo dan sisa tagihan.
- Reimbursement: atasan = manager modul pengaju (Sales → Sales Manager cabangnya, Purchasing →
  Purchasing Manager, Engineering → Engineering Manager); peran tanpa manager → Superadmin. Pengaju
  tidak bisa menyetujui miliknya sendiri. Ditolak wajib alasan.
- HPP di laporan: jalur Customer = nilai stok keluar (harga Inventory saat keluar); jalur Engineering =
  **biaya aktual produksi** dari Production (008), bukan estimasi Engineering.
- Laba = laba kotor − reimbursement − overhead pabrik yang tidak terserap (dari 008).
- Accounting cabang hanya melihat dokumen cabangnya; Accounting pusat melihat AP dan laporan semua
  cabang. Semua perubahan tercatat (siapa, kapan, apa).

## Hubungan dengan modul lain
- **Masuk**: Surat Jalan diterima dan SO (005); retur penjualan (005); PO yang ditutup (009); biaya aktual
  produksi dan overhead tidak terserap (008); nilai stok keluar (003); customer, vendor, termin (002);
  interval reminder, kategori reimbursement, rekening bank (Settings 002).
- **Keluar**: status Invoiced/Closed ke SO (005); status pembayaran AP ke Purchase (009); AR/AP aging dan
  arus kas ke Dashboard (011).

## Di luar cakupan
- Jurnal akuntansi, buku besar, neraca, laporan pajak & e-faktur, rekonsiliasi bank otomatis,
  multi-mata uang, payroll, anggaran.

## Pertanyaan terbuka
- **Uang muka (DP)** untuk jalur Engineering: usul ada **invoice DP** (% dari SO) yang bisa dibuat sebelum
  produksi, lalu dipotong di invoice pelunasan.
- **Retur setelah invoice**: usul **nota kredit** otomatis dari Sales Return (salah part/reject) yang
  mengurangi sisa piutang invoice terkait.
- **Rekening bank perusahaan**: usul daftar rekening per cabang di Settings, dipakai di invoice dan saat
  mencatat pembayaran; laporan bisa difilter per rekening.
- **Pembayaran AP**: usul tanpa approval (Accounting pusat langsung mencatat), dengan daftar "AP jatuh
  tempo minggu ini" sebagai pengingat internal.
- **Kategori reimbursement**: usul default transport, makan, parkir & tol, ATK, lain-lain (bisa diubah).
- **Batas reimbursement**: usul tanpa batas nominal di rilis pertama.

## Keputusan
- 2026-10-09: PRD ditulis dari PRD induk §4.10 dan keputusan sebelumnya: Accounting per cabang,
  pembelian (dan AP) di pusat, invoice terkunci dari SO, draft otomatis dari SJ diterima / PO closed,
  bukan jurnal akuntansi penuh.
