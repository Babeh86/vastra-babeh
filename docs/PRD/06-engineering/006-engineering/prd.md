# PRD — 006 Engineering

Status: **Draft**

Modul: 06-engineering · Rujukan: [PRD induk §4.6](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Engineering menghitung **HPP untuk keseluruhan job** pekerjaan custom, disetujui Engineering Manager,
sebagai acuan biaya bagi Sales. Engineering hanya menentukan HPP; harga jual dan kelengkapan
penawaran ditentukan Sales.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Engineering | Membuat permintaan sendiri, menganalisa gambar, menghitung HPP, submit | Pusat |
| Engineering Manager | Menyetujui / menolak estimasi (bukan miliknya sendiri) | Pusat |
| Sales | Membuat permintaan estimasi, memakai HPP untuk quotation | Cabang sendiri |

## Alur
```
Permintaan (Sales atau Engineering) → On Process (analisa gambar → tinjau saran material → hitung HPP)
  → Submit → Waiting Approval → Eng. Manager: Setujui → Estimated / Tolak (alasan) → On Process
Estimated → Sales: Proceed to Quotation (isi harga jual) → Quoted → SO → PPIC (BOM dari material estimasi)
```

## Fitur
- Daftar estimasi per status dengan KPI (belum dikerjakan, sedang dihitung, menunggu approval,
  rata-rata waktu).
- **Analisa gambar** (simulasi di prototipe) → saran material yang ditinjau sebelum masuk hitungan.
- **Editor HPP**: material (harga Inventory, peringatan stok kurang), labor, consumable → Total 1;
  indirect % (default Settings) → Total 2; **HPP** dan **HPP/unit**.
- Approval Engineering Manager dengan riwayat.

## Perubahan dari keputusan 007–011
- **Daftar material estimasi menjadi titik awal BOM** di PPIC (bila produk tidak ada di Library) (007).
- **HPP estimasi vs biaya aktual**: setelah produksi selesai, estimasi menampilkan biaya aktual dari
  Production sebagai pembanding (selisih per komponen) (008/010).
- **Labor** memilih **jabatan** dengan tarif dari master (bisa diubah), supaya sama dengan cara
  Production menghitung biaya aktual (002/008).

## Aturan bisnis
- HPP dihitung ulang server; hanya bisa diedit saat requested/on_process.
- Submit butuh ≥ 1 baris; approve/reject hanya Engineering Manager, tolak wajib alasan.
- Estimasi tidak menggerakkan stok; qty > stok hanya peringatan.
- Engineering tidak menentukan harga jual, margin, atau lead time.

## Hubungan dengan modul lain
- **Masuk**: permintaan dari Sales (004), part & harga (002/003), % indirect (Settings), jabatan & tarif
  (002), biaya aktual (008).
- **Keluar**: HPP ke quotation (004); material & gambar ke PPIC (007); HPP pembanding di laporan (010).

## Di luar cakupan
- Library estimasi, ECN formal, parser CAD sungguhan (prototipe: simulasi).

## Pertanyaan terbuka
- Tidak ada.

## Keputusan
- 2026-10-05: Engineering hanya HPP; permintaan dari Sales atau Engineering; analisa gambar sebelum
  menghitung HPP.
- 2026-10-09: PRD ditulis ulang dari yang sudah dibangun + perubahan dari PRD 007–011.
