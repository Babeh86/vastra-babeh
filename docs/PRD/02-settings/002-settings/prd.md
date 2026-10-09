# PRD — 002 Settings

Status: **Disetujui**

Modul: 02-settings · Rujukan: [PRD induk §4.2](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Semua angka dan aturan yang berbeda per perusahaan diatur di satu tempat, bukan di kode: profil
perusahaan (kop surat), penomoran dokumen, batas diskon, target, parameter PPIC/Engineering/
Purchase/Accounting.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Superadmin | Mengubah semua bagian | Semua |
| PPIC | Mengisi **komponen overhead pabrik per bulan** (008) | Jakarta |
| Peran lain | Hanya memakai nilainya | — |

## Fitur
- **Profil perusahaan**: logo, nama, alamat, kontak, NPWP; **rekening bank per cabang** (diubah, 010).
- **Penomoran**: pola dengan token `{PREFIX}{YYYY}{YY}{MM}{BRANCH}{SEQ:n}`, reset per bulan/tahun/tidak,
  pratinjau nomor berikutnya; nomor tidak bisa diedit manual.
- **Penjualan**: diskon maks Sales & Sales Manager, target per bulan (total + per sales).
- **PPIC**: jam kerja/shift, hari kerja, scrap default, metode gross (kali/yield), safety stock,
  allowance.
- **Engineering**: default % overhead, admin, depresiasi, safety, maintenance.
- **Accounting**: interval reminder jatuh tempo, default termin.

## Perubahan dari keputusan 007–011
- **Penomoran** ditambah: Goods Receipt, Tagihan vendor (AP), Invoice DP, Nota kredit, Reimbursement,
  Laporan harian produksi (007–010).
- **Purchase** (baru): batas selisih harga yang memicu peringatan (default 5%), masa berlaku tautan
  vendor (default 7 hari) (009).
- **Accounting**: rekening bank per cabang, kategori reimbursement (transport, makan, parkir & tol, ATK,
  lain-lain) dengan **batas nominal per kategori** (0 = tanpa batas), default % DP jalur Engineering (010).
- **Overhead pabrik** (baru, diisi PPIC): komponen standar (sewa pabrik, listrik & air umum, supervisi,
  QC, perawatan umum, kebersihan & K3, asuransi, penyusutan bangunan; bisa ditambah), nominal per bulan,
  basis pembebanan; tarif per jam tampil otomatis (008).

## Aturan bisnis
- Tiap bagian disimpan sendiri; hanya Superadmin, kecuali overhead pabrik oleh PPIC.
- Perubahan setting berlaku untuk dokumen berikutnya, tidak mengubah dokumen yang sudah dibuat.
- Nomor terbit sesuai tanggal dokumen dan periode reset; tidak pernah dobel.
- Semua perubahan tercatat (siapa, kapan, nilai lama → baru).

## Hubungan dengan modul lain
- **Keluar**: kop & penomoran untuk semua dokumen; parameter ke Sales (004/005), Engineering (006),
  PPIC/Production (007/008), Purchase (009), Accounting (010), target ke Dashboard (011).

## Di luar cakupan
- Tema & nama aplikasi (tetap lewat `.env`), pengaturan pajak selain PPN 11%, multi-mata uang.

## Keputusan
- 2026-10-09: PRD ditulis ulang dari yang sudah dibangun + perubahan dari PRD 007–011.
- 2026-10-09: Default DP jalur Engineering 30%, bisa diubah per SO.
- 2026-10-09: PRD disetujui.
