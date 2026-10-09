# PRD — 011 Dashboard, Notifikasi & Audit

Status: **Draft**

Modul: 11-dashboard · Rujukan: [PRD induk §4.11–4.12](../../../PRD.md)

## Tujuan
Setiap orang membuka aplikasi dan langsung tahu **apa yang perlu dikerjakan hari ini** dan **bagaimana
kondisi bisnis**: dashboard per peran dengan grafik yang bisa diklik sampai ke dokumen, pusat
notifikasi, kotak approval, pencarian global, dan riwayat perubahan di setiap dokumen.

## Pengguna & peran
| Peran | Yang dilihat | Cakupan |
|---|---|---|
| Semua peran | Dashboard sesuai perannya, notifikasi miliknya, pencarian global (hanya dokumen yang boleh dilihat) | Sesuai cakupan peran |
| Manager & approver | Kotak approval berisi semua yang menunggu keputusannya | Sesuai cakupan peran |
| Superadmin | Dashboard semua modul dan semua cabang, audit seluruh sistem | Semua |

## Alur
```
Login → Dashboard peran (kartu "perlu tindakan" di atas, grafik di bawah)
  → klik kartu / titik grafik → daftar dokumen yang sudah terfilter → buka dokumen
Kejadian di modul (approval, stok minimum, jatuh tempo, transfer, kendala) → notifikasi (lonceng)
  → klik → dokumen terkait → selesai ditindak → notifikasi tertandai dibaca
```

## Fitur
- **Dashboard per peran** dengan rentang **bulan / 6 bulan / 1 tahun** dan filter cabang (untuk yang
  berwenang). Grafik dominan **garis**; batang hanya untuk perbandingan kategori.
  - Sales: quotation per status, **target vs SO**, funnel Quotation → SO → Invoice, top customer,
    pengiriman tertunda.
  - Engineering: estimasi menunggu approval, rata-rata waktu estimasi.
  - PPIC/Production: WO per status, aktual vs target harian, beban mesin, kendala terbuka.
  - Purchase: PO per status, pengeluaran per vendor, PO terlambat, request menunggu.
  - Warehouse/Inventory: tren nilai stok per cabang, item di bawah minimum, transfer berjalan, opname
    terakhir, tugas gudang hari ini.
  - Accounting: umur AR/AP, arus kas masuk/keluar bulanan, jatuh tempo minggu ini, reimbursement
    menunggu pembayaran.
  - Superadmin: ringkasan semua di atas + penjualan dan laba per cabang.
- **Kartu "perlu tindakan"** di atas tiap dashboard: jumlah pekerjaan yang menunggu peran itu.
- **Semua kartu dan grafik bisa diklik** ke daftar terfilter (mis. klik "PO terlambat" → daftar PO
  terlambat).
- **Pusat notifikasi (lonceng)**: approval menunggu, stok minimum, jatuh tempo, request transfer,
  kendala produksi, PO dari vendor terlambat. Tandai dibaca satu/semua; klik membuka dokumen.
- **Kotak approval**: satu tempat untuk semua yang menunggu persetujuan pengguna (diskon, HPP, PO,
  bon pengambilan, laporan harian, bon simpan, opname, reimbursement), bisa setujui/tolak langsung.
- **Pencarian global** (command menu): nomor dokumen, part, customer, vendor.
- **Audit trail** di setiap dokumen: siapa, kapan, apa yang berubah (nilai lama → baru), termasuk
  override Superadmin.

## Aturan bisnis
- Angka dashboard dihitung dari data modul yang sama dengan daftar asalnya (angka di kartu = jumlah di
  daftar setelah diklik).
- Cakupan data mengikuti peran: dashboard, notifikasi, pencarian, dan kotak approval tidak pernah
  menampilkan dokumen di luar cakupan pengguna.
- Approval dari kotak approval memakai aturan yang sama dengan di dokumennya (alasan wajib saat menolak).
- Audit tidak bisa diubah atau dihapus siapa pun.
- Nilai uang tidak ditampilkan ke peran yang tidak berhak melihatnya (mis. operator/Production).

## Hubungan dengan modul lain
- **Masuk**: data dan kejadian dari semua modul 002–010.
- **Keluar**: tidak ada; dashboard hanya membaca dan mengarahkan ke modul asal.

## Di luar cakupan
- Dashboard yang bisa disusun sendiri (drag & drop widget), laporan kustom, kirim laporan terjadwal ke
  email, notifikasi push ke HP/WhatsApp.

## Pertanyaan terbuka
- **Beranda**: usul dashboard peran **menggantikan** beranda (launchpad) saat ini sebagai halaman pertama
  setelah login; launchpad tetap bisa dibuka dari menu.
- **Pengguna dengan beberapa peran**: usul satu dashboard yang menggabungkan kartu dari semua perannya.
- **Notifikasi email**: usul di prototipe hanya in-app + log "email terkirim" (sesuai PRD induk).
- **Penyimpanan audit**: usul audit disimpan selamanya; tampilan di dokumen 20 entri terakhir + "lihat
  semua".
- **Target penjualan**: usul dibaca dari Settings (per sales dan total per bulan) yang sudah ada.

## Keputusan
- 2026-10-09: PRD ditulis dari PRD induk §4.11 (dashboard per peran, rentang bulan/6 bulan/1 tahun,
  dominan grafik garis, semua bisa diklik) dan §4.12 (notifikasi, audit, pencarian global, approval
  inbox).
