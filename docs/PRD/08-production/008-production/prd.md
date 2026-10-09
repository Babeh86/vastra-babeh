# PRD — 008 Production

Status: **Draft**

Modul: 08-production · Rujukan: [PRD induk §4.8](../../../PRD.md) · Hulu: [PRD PPIC](../../07-ppic/007-ppic/prd.md)

## Tujuan
Production mengerjakan Work Order dari PPIC di lantai pabrik dan **mencatat apa yang sebenarnya terjadi**:
progres tiap operasi, jumlah baik dan reject, kendala mesin, hasil harian, sampai barang jadi
disimpan ke gudang. Catatan ini dibandingkan dengan rencana PPIC supaya penyimpangan terlihat cepat
dan PPIC bisa menyusun ulang rencana.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Production | Menerima Work Order, menerima bahan, mencatat progres per operasi, melapor kendala mesin, membuat laporan harian dan bon simpan barang jadi | Jakarta (pabrik) |
| PPIC | Merilis Work Order, melihat progres dan kendala, menyusun ulang jadwal, **menyetujui bon simpan** | Jakarta |
| Warehouse | Menyerahkan bahan sesuai bon pengambilan, **menerima barang jadi** ke gudang | Jakarta |
| Sales | Menerima kabar "siap dikirim" lewat PPIC (tidak bekerja di modul ini) | Cabang sendiri |
| Superadmin | Semua | Semua |

## Alur
```
Work Order dirilis PPIC ──> Production menerima WO
  → mengambil bahan (bon pengambilan sudah disetujui Warehouse)
  → mengerjakan operasi sesuai routing: mulai → (jeda) → selesai, mencatat qty baik & reject
  → bila ada kendala mesin: catat jenis, waktu mulai/selesai → PPIC mendapat laporan → PPIC menyusun ulang
  → operasi terakhir selesai → Work Order Done
  → Production membuat bon simpan → PPIC menyetujui → Warehouse menerima
  → barang masuk gudang WIP (sub-assy) atau FG (produk jadi) → PPIC menutup WO & melapor ke Sales
```

## Fitur
- **Work Order saya**: daftar WO yang dirilis ke Production, dengan operasi, mesin, target qty, tanggal
  rencana, dan material yang harus diambil. Menunjukkan WO yang terhambat kendala.
- **Terminal operator**: layar sederhana (cocok untuk tablet di lantai) untuk memilih WO dan operasi,
  menekan mulai/jeda/selesai, dan mengisi qty baik dan reject beserta alasannya.
- **Progres aktual vs rencana**: per WO, per operasi, dan per mesin — qty dan waktu aktual dibandingkan
  dengan rencana PPIC, terlambat/maju ditandai.
- **Kendala mesin**: catat kendala (mesin rusak, menunggu material, perawatan, lainnya) dengan waktu
  mulai dan selesai. Mesin berstatus berhenti selama kendala berjalan; WO terkait ditandai terhambat
  dan PPIC langsung melihatnya.
- **Hasil produksi harian**: ringkasan per hari — target vs aktual per WO dan per mesin, qty reject.
  Terhitung otomatis dari catatan progres; Production menutup hari dan bisa menambah catatan.
- **Bon simpan barang jadi**: dibuat Production dari hasil WO yang selesai (qty ≤ qty baik yang belum
  disimpan). Disetujui PPIC, lalu diterima Warehouse.
- **Riwayat & catatan**: semua catatan progres, kendala, dan bon tersimpan dengan siapa dan kapan.

## Aturan bisnis
- Production hanya bisa mengerjakan WO berstatus *Released* atau *In Progress*.
- Operasi berurutan sesuai routing: qty yang boleh dikerjakan di sebuah operasi tidak melebihi qty baik
  yang sudah selesai di operasi sebelumnya.
- Qty baik + qty reject di sebuah operasi tidak boleh melebihi qty yang masuk. Reject wajib punya alasan.
- Kendala mesin wajib punya jenis dan waktu mulai; mesin tidak bisa dipakai operasi baru selama berstatus
  berhenti.
- WO otomatis menjadi *In Progress* saat operasi pertama dimulai dan *Done* saat operasi terakhir
  selesai penuh. PPIC yang menutupnya (*Closed*).
- Bon simpan tidak bisa melebihi qty baik yang belum disimpan; barang baru masuk stok setelah Warehouse
  menerima. Sub-assy masuk gudang WIP, produk jadi masuk FG.
- Production tidak butuh approval untuk mencatat progres dan kendala. Satu-satunya approval adalah
  persetujuan PPIC atas bon simpan.
- Berlaku hanya di Jakarta.

## Hubungan dengan modul lain
- **Masuk**: Work Order, routing, jadwal, dan bon pengambilan dari PPIC (007); bahan yang diserahkan
  Warehouse dan gudang WIP/FG (003); daftar mesin dan workstation (002).
- **Keluar**: progres dan kendala ke PPIC (007); bon simpan ke Warehouse (003) setelah persetujuan PPIC;
  barang jadi yang masuk FG memicu PPIC melapor ke Sales (005); angka produksi dan reject ke Dashboard
  (011); nilai barang jadi ke Accounting (010).

## Di luar cakupan
- Inspeksi mutu terperinci (SPC, NCR), instruksi kerja langkah demi langkah dan as-built record,
  OEE, absensi/jam kerja per operator, pencetakan label barcode, andon/layar TV lantai pabrik.

## Pertanyaan terbuka
- **Siapa yang mencatat progres**: usul satu peran Production (operator/kepala produksi) memakai terminal
  yang sama, tanpa pemisahan operator dan supervisor.
- **Material yang kurang saat produksi**: usul PPIC membuat bon pengambilan tambahan; pengembalian sisa
  bahan dan rework tidak dilacak khusus pada rilis pertama.
- **Nilai barang jadi saat masuk gudang**: usul memakai **biaya material** yang sudah dikeluarkan lewat
  bon pengambilan (harga Inventory) dibagi qty; tenaga kerja dan overhead belum dimasukkan.
- **Layar andon / TV**: usul tidak masuk rilis pertama; terminal operator masuk.
- **Laporan harian**: usul terhitung otomatis dan ditutup oleh Production, bukan diisi manual dari nol.

## Keputusan
- 2026-10-09: PRD ditulis dari PRD induk §4.8 dan keputusan PPIC (WO per sub-assy, bon pengambilan oleh
  PPIC, PPIC tanpa approval kecuali bon simpan).
