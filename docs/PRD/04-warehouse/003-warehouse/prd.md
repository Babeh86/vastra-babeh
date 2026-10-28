# PRD — 003 Warehouse

Status: **Disetujui**

Modul: 04-warehouse · Rujukan: [PRD induk §4.4](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Gudang tiap cabang mencatat semua barang masuk dan keluar lewat satu pintu, memindahkan stok antar
cabang, menghitung stok fisik (opname), dan mengerjakan tugas dari modul lain dari satu layar tugas.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Warehouse (tiap cabang) | Barang masuk/keluar, transfer, opname, layar tugas, permintaan pembelian cabang | Cabang sendiri |
| Superadmin | Semua | Semua |

## Alur
```
Transfer: cabang peminta → Requested → cabang asal Approve (stok asal −, In Transit) → tujuan Terima (+)
          Batal sebelum Received → stok kembali ke asal
Opname:   Draft (snapshot) → Counting → Review (selisih) → Posted (ADJUST)
Tugas:    picking SJ · goods receipt PO · bon pengambilan · bon simpan · retur → kerjakan → stok bergerak
```

## Fitur
- **Barang masuk/keluar manual** dengan asal/tujuan (customer, supplier, produksi, lainnya) dan nomor
  dokumen otomatis.
- **Transfer antar cabang** dengan tab masuk/keluar dan jumlah yang menunggu aksi.
- **Stock opname** dengan lembar hitung dan berita acara yang bisa dicetak.
- **Layar tugas sebagai tempat kerja** (revisi 2026-10-28): baris dan kartu ringkas dapat diklik;
  goods receipt dicatat lewat dialog langsung dari layar tugas; picking surat jalan diceklis per item
  lalu *Selesai picking*; bon pengambilan disetujui penuh atau **sebagian** dengan bukti terima; bon
  simpan diterima dengan penerima tercatat otomatis.
- **Riwayat tugas**: tab *Selesai* berisi dokumen, jenis, hasil, pelaku, dan waktu, dengan filter
  tanggal.
- **Pencarian & filter tugas**: nomor dokumen/WO, jenis tugas, cabang (Superadmin), dan rentang tanggal.
- **Penugasan ringan**: setiap tugas punya *dikerjakan oleh*, prioritas (Normal/Tinggi/Urgent), dan
  catatan.
- **Detail bon simpan**: halaman sendiri; Warehouse dapat menerima, PPIC dapat melihat (read-only).

## Perubahan dari keputusan 007–011
- **Penerimaan barang pembelian di cabang peminta** (009): Goods Receipt per PO dikerjakan Warehouse
  gudang tujuan; larangan barang dari supplier di luar Jakarta dihapus.
- **Permintaan pembelian dari cabang** dibuat Warehouse cabang ke Purchasing pusat (009).
- **Layar tugas gudang** (baru): satu daftar per cabang berisi picking SJ (005), goods receipt (009),
  persetujuan bon pengambilan (007), penerimaan bon simpan FG (008), retur reject ke vendor (009).
- **Bon pengambilan** disetujui Warehouse → stok keluar ke produksi; **bon simpan** diterima → masuk FG
  per project.

## Aturan bisnis
- Semua perubahan saldo lewat satu pintu mutasi (aturan nilai & stok minus ditulis sekali).
- Warehouse hanya bertindak untuk cabangnya (403); Superadmin semua.
- Transfer: stok asal berkurang saat Approve, tujuan bertambah saat diterima; batal wajib alasan.
- Opname tanpa membekukan gudang; selisih dihitung terhadap qty saat posting, dengan peringatan bila
  ada mutasi sejak snapshot.
- Barang masuk manual tanpa dokumen PO memakai harga Inventory (tidak mengubah harga).
- **Angka kartu ringkas dihitung dari dokumen sumber** per cabang user (bukan dari agregat daftar
  tugas), sehingga angka pada kartu sama dengan jumlah baris saat kartu itu difilter.
- **Tugas yang sudah diproses tidak hilang**: masuk tab *Selesai* dengan hasil, pelaku, dan waktu.
- **Setujui sebagian bon pengambilan** wajib alasan; qty disetujui ≤ qty diminta; sisa yang tidak
  disetujui tidak mengeluarkan stok. Bukti terima mencatat **nama penerima (wajib)** dan foto/catatan
  (opsional).
- **Penerima bon simpan dicatat otomatis** dari user yang menekan *Terima* (nama + waktu) dan tidak
  dapat diubah.
- Prioritas tugas default **Normal**. PPIC hanya boleh **melihat** bon simpan (aksi tulis 403).
- Pencarian/filter hanya menyempitkan daftar; tidak mengubah cakupan cabang yang sudah berlaku.

## Hubungan dengan modul lain
- **Masuk**: SJ (005), bon pengambilan (007), bon simpan (008), PO (009/012).
- **Keluar**: saldo & riwayat ke Inventory (003); barang keluar/masuk sebagai dasar AR/AP (010).
- **PPIC (007)**: melihat detail dan status bon simpan (read-only) tanpa bisa menerima.

## Di luar cakupan
- Stok per rak, barcode/scan wajib, ekspedisi, put-away/penempatan rak, aplikasi mobile native,
  integrasi hardware (timbangan/printer label).

## Perubahan dari keputusan 2026-10-28 (Tugas Gudang)

Rincian gap & bukti kode: [issue-tugas-gudang.md](issue-tugas-gudang.md). Ringkasnya:

- Layar tugas naik dari "pengingat" menjadi "tempat kerja": GR dicatat lewat dialog, picking SJ
  diselesaikan dengan ceklis, bon pengambilan bisa disetujui sebagian + bukti terima.
- Tugas tidak lagi hilang setelah diproses; ada tab *Selesai* dengan pelaku dan waktu.
- Kartu ringkas dihitung dari dokumen sumber (bukan agregat tugas) agar angkanya cocok dengan filter.
- Bon simpan mendapat halaman detail dan dapat dilihat PPIC (read-only).
- Pencarian & filter (jenis, cabang, tanggal) dan penugasan ringan (pemilik, prioritas, catatan).

## Keputusan
- 2026-10-05: Transfer berkurang saat Approve; opname tanpa bekukan gudang; layar tugas dibangun
  bersama modul pemiliknya.
- 2026-10-09: Barang pembelian diterima di gudang cabang peminta; Warehouse cabang membuat permintaan
  pembelian. PRD ditulis ulang dari yang sudah dibangun.
- 2026-10-09: Barang masuk manual dari supplier tanpa PO hanya Superadmin (koreksi); pembelian normal lewat PO + Goods Receipt.
- 2026-10-09: PRD disetujui.
- 2026-10-28: **Tugas gudang** (hasil interview): GR dicatat lewat dialog di layar tugas; picking SJ
  diceklis + *Selesai picking*; riwayat lewat tab *Selesai*; bon simpan punya halaman detail dan
  PPIC read-only; KPI dari dokumen sumber per cabang; pencarian + filter jenis/cabang/tanggal;
  bon pengambilan bisa **disetujui sebagian** dengan alasan dan **bukti terima** (nama penerima
  wajib, foto/catatan opsional); penerima bon simpan otomatis dari user; penugasan ringan
  (dikerjakan oleh, prioritas Normal/Tinggi/Urgent, catatan). Barcode/put-away/mobile tetap non-goal.
