# PRD — 002 Master Data

Status: **Draft**

Modul: 01-master-data · Rujukan: [PRD induk §3, §4.1](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Satu sumber data rujukan untuk semua modul: part, jasa, customer, vendor, mesin & workstation,
cabang & lokasi, user, peran & izin, serta referensi kecil (satuan, kategori, jenis material).
Modul lain hanya memilih dari sini, tidak mengetik ulang.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Superadmin | Mengelola semua master, user, peran & izin | Semua |
| Purchasing | Menambah/mengubah part dan vendor (juga langsung dari request pembelian) | Pusat |
| PPIC | Mengelola **jabatan operator & tarif**, tarif khusus per workstation (baru, dari 008) | Jakarta |
| Peran lain | Melihat master yang dipakai modulnya | Sesuai peran |

## Alur
```
Superadmin / pemilik data → buat atau impor CSV → master aktif → dipilih di dokumen modul lain
Master yang sudah dipakai dokumen → hanya bisa dinonaktifkan, tidak dihapus
```

## Fitur
- **Part**: kode, nama, kategori, satuan, material, harga beli terakhir, harga Inventory, harga jual,
  minimum per cabang, lead time, vendor utama, gambar; detail part menampilkan stok per cabang.
- **Jasa**, **Customer** (NPWP, alamat, kontak, email, termin, limit kredit), **Vendor** (NPWP, kontak,
  email untuk PO & tautan penawaran, termin, lead time).
- **Mesin & Workstation**: cabang (hanya Jakarta), jam kerja/hari, hari kerja/bulan, efisiensi,
  **tarif per jam mesin**.
- **Cabang & Lokasi**, **User** (satu cabang per user, Superadmin semua), **Peran & Izin**
  (`domain.object.action`, dikelompokkan per modul).
- **Referensi kecil**: satuan, kategori part, jenis material.
- Impor CSV & ekspor untuk Part, Customer, Vendor; semua daftar bisa dicari, difilter, diurutkan.

## Perubahan dari keputusan 007–011
- **Jabatan operator** (baru): nama jabatan + tarif dasar per jam; **tarif khusus per workstation**
  untuk jabatan tertentu (008). Dikelola PPIC.
- **Riwayat harga beli** di detail part: tanggal, vendor, nomor PO, harga, qty, beserta terendah/
  tertinggi/rata-rata 12 bulan (009).
- **Detail part** menampilkan stok tercadang per project (007).
- **Peran baru / penyesuaian**: Accounting pusat = Accounting cabang Jakarta dengan izin AR semua
  cabang + AP (010); peran Production & PPIC tanpa izin melihat nilai uang di layar lantai pabrik (008).
- **Atasan reimbursement** mengikuti peran: manager modul, peran tanpa manager → Superadmin (010).

## Aturan bisnis
- Kode unik per master (409); email customer/vendor wajib valid.
- Mesin/workstation hanya di cabang produksi (Jakarta).
- Hanya Superadmin yang mengubah peran user; peran bawaan tidak bisa dihapus.
- Master yang sudah dipakai dokumen hanya bisa dinonaktifkan.
- Tarif (mesin, jabatan) yang berubah hanya berlaku untuk pencatatan berikutnya; biaya yang sudah
  tercatat tidak dihitung ulang.

## Hubungan dengan modul lain
- **Keluar**: semua modul 003–011 memakai master ini.
- **Masuk**: part/vendor baru dari Purchase (009); harga Inventory & harga beli terakhir dari
  Inventory (003); riwayat harga dari PO (009).

## Di luar cakupan
- Reset password, 2FA, struktur organisasi/HR, multi-perusahaan.

## Pertanyaan terbuka
- **Harga jual part** saat harga Inventory naik: usul tidak berubah otomatis; Sales/Superadmin
  mengubah manual, dengan tanda bila margin di bawah 0.

## Keputusan
- 2026-10-05: 13 akun demo sesuai peran; Purchasing boleh menambah part & vendor.
- 2026-10-09: PRD ditulis ulang dari yang sudah dibangun + perubahan dari PRD 007–011.
