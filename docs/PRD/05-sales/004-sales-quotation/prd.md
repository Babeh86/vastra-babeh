# PRD — 004 Sales: Quotation

Status: **Draft**

Modul: 05-sales · Rujukan: [PRD induk §4.5](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Sales membuat, mengirim, merevisi, dan menutup penawaran untuk dua jalur — **Customer** (part dari
stok, jasa, baris custom) dan **Engineering** (pekerjaan custom berdasarkan HPP Engineering) — dengan
hitungan otomatis, batas diskon per peran, dan PDF berkop perusahaan.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Sales | Membuat & mengelola quotation miliknya, membuat permintaan estimasi | Milik sendiri |
| Sales Manager | Semua quotation cabangnya, menyetujui diskon di atas batas Sales | Cabang sendiri |
| Superadmin | Semua, tanpa batas diskon | Semua |

## Alur
```
Customer:    Draft → Created → (Kirim) Negotiation ↺ revisi R1, R2 → Won (+PO customer) / Lost (alasan)
             diskon > batas Sales → Waiting Approval → Sales Manager setuju/tolak
Engineering: Permintaan estimasi → Engineering (006) → Estimated → Proceed to Quotation → Draft → …
Won → SO otomatis (005)
```

## Fitur
- Daftar quotation dengan tab status, filter, KPI (nilai negosiasi, win rate, menunggu approval,
  kedaluwarsa), duplikat.
- Editor: baris part (harga jual master, **Ready/Indent per cabang**), jasa, custom; diskon, PPN 11%,
  T&C; jalur Engineering: harga jual diisi Sales dengan **HPP/unit** sebagai acuan.
- Revisi dengan perbandingan, riwayat, kirim lewat PDF + email.
- Permintaan estimasi ke Engineering dengan lampiran gambar.

## Perubahan dari keputusan 007–011
- **Ready/Indent** memakai stok **tersedia** (dikurangi stok tercadang project) (003/007).
- Approval diskon juga muncul di **kotak approval** dan notifikasi (011).
- Grafik quotation per status, target vs SO, funnel ada di Dashboard Sales (011).

## Aturan bisnis
- Harga part/jasa diambil server dari master; harga item Engineering diisi Sales.
- Diskon > batas Sales → approval Sales Manager cabangnya; Sales Manager tidak boleh melebihi batasnya.
- Hanya Draft bisa dihapus; Won wajib PO customer; Lost wajib alasan.
- Sales hanya melihat miliknya; Sales Manager cabangnya; semua angka dihitung ulang di server.

## Hubungan dengan modul lain
- **Masuk**: part, jasa, customer (002); stok (003); HPP (006); batas diskon & penomoran (002).
- **Keluar**: SO (005); permintaan estimasi (006); data Dashboard (011).

## Di luar cakupan
- Email sungguhan, tanda tangan digital, multi-mata uang.

## Pertanyaan terbuka
- Tidak ada.

## Keputusan
- 2026-10-05: Approval diskon berhenti di Sales Manager; Superadmin pengendali penuh.
- 2026-10-09: PRD ditulis ulang dari yang sudah dibangun + perubahan dari PRD 007–011.
