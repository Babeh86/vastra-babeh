# PRD — 008 Production

Status: **Draft**

Modul: 08-production · Rujukan: [PRD induk §4.8](../../../PRD.md) · Hulu: [PRD PPIC](../../07-ppic/007-ppic/prd.md)

## Tujuan
Production mengerjakan Work Order dari PPIC di lantai pabrik dan **mencatat apa yang sebenarnya terjadi**:
progres tiap operasi, jumlah baik dan reject, waktu aktual, kendala mesin, hasil harian, sampai barang
jadi disimpan ke gudang. Catatan ini dilaporkan ke PPIC dan dibandingkan dengan rencana supaya
penyimpangan terlihat cepat. Dari catatan yang sama dihitung **biaya produksi aktual yang lengkap**
untuk setiap barang jadi, dan semua orang bisa melihat pekerjaan yang sedang berlangsung di layar
lantai pabrik.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Production | **Satu-satunya yang mencatat progres aktual.** Menerima Work Order dan bahan, mencatat progres per operasi, melapor kendala mesin, menutup laporan harian, membuat bon simpan barang jadi. Operator dan kepala produksi memakai peran dan terminal yang sama | Jakarta (pabrik) |
| PPIC | Merilis Work Order, menerima laporan progres dan kendala, menyusun ulang jadwal, **menyetujui laporan harian dan bon simpan** | Jakarta |
| Warehouse | Menyerahkan bahan sesuai bon pengambilan, **menerima barang jadi** ke gudang | Jakarta |
| Sales | Menerima kabar "siap dikirim" lewat PPIC (tidak bekerja di modul ini) | Cabang sendiri |
| Semua peran | Melihat layar lantai pabrik (WIP yang sedang berlangsung) | Hanya baca |
| Superadmin | Semua | Semua |

## Alur
```
Work Order dirilis PPIC ──> Production menerima WO
  → mengambil bahan (bon pengambilan sudah disetujui Warehouse)
  → mengerjakan operasi sesuai routing: mulai → (jeda) → selesai, mencatat qty baik & reject
  → bila ada kendala mesin: catat jenis, waktu mulai/selesai → PPIC mendapat laporan → PPIC menyusun ulang
  → akhir hari: Production menutup laporan harian → PPIC menyetujui
  → operasi terakhir selesai → Work Order Done → biaya produksi aktual dihitung
  → Production membuat bon simpan → PPIC menyetujui → Warehouse menerima
  → barang masuk gudang WIP (sub-assy) atau FG (produk jadi) dengan nilai biaya aktual
  → PPIC menutup WO & melapor ke Sales
```
Sepanjang proses, **layar lantai pabrik** menampilkan WO yang sedang berjalan, progres, dan status mesin.

## Fitur
- **Work Order saya**: daftar WO yang dirilis ke Production, dengan operasi, mesin, target qty, tanggal
  rencana, dan material yang harus diambil. Menunjukkan WO yang terhambat kendala.
- **Terminal operator**: layar sederhana (cocok untuk tablet di lantai) untuk memilih WO dan operasi,
  menekan mulai/jeda/selesai, mengisi jumlah operator, serta qty baik dan reject beserta alasannya.
  Waktu aktual dan jumlah operator dari sini menjadi dasar biaya tenaga kerja dan mesin.
- **Progres aktual vs rencana**: per WO, per operasi, dan per mesin — qty dan waktu aktual dibandingkan
  dengan rencana PPIC, terlambat/maju ditandai.
- **Kendala mesin**: catat kendala (mesin rusak, menunggu material, perawatan, lainnya) dengan waktu
  mulai dan selesai. Mesin berstatus berhenti selama kendala berjalan; WO terkait ditandai terhambat
  dan PPIC langsung melihatnya.
- **Hasil produksi harian**: ringkasan per hari — target vs aktual per WO dan per mesin, qty reject.
  Terhitung otomatis dari catatan progres; Production menutup hari dan bisa menambah catatan, lalu
  **PPIC menyetujui**. Laporan yang sudah disetujui terkunci.
- **Biaya produksi aktual (lengkap)**: untuk setiap WO dihitung dari catatan aktual — biaya material,
  tenaga kerja, mesin, dan overhead pabrik — lalu dibagi qty baik menjadi biaya per unit. Ditampilkan
  per komponen dan dibandingkan dengan HPP estimasi Engineering (selisih per komponen).
- **Layar lantai pabrik (andon)**: tampilan layar besar, hanya baca, untuk semua orang melihat WIP yang
  sedang berlangsung — WO aktif per mesin/workstation, progres, status mesin (jalan / berhenti /
  kendala), target vs aktual hari ini, dan WO yang terhambat. Menyegarkan diri otomatis.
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
- Production tidak butuh approval untuk mencatat progres dan kendala. Persetujuan PPIC diperlukan untuk
  **laporan harian** dan **bon simpan**.
- **Biaya produksi aktual** per WO:
  `material (bon pengambilan × harga Inventory) + tenaga kerja (jam aktual × jumlah operator × tarif/jam)
  + mesin (jam mesin aktual × tarif/jam mesin dari master) + overhead pabrik (% dari biaya langsung)`.
  Biaya barang reject ditanggung barang baik (dibagi qty baik). Tarif mesin dari master sudah memuat
  depresiasi, perawatan, dan energi, sehingga tidak dihitung dua kali di overhead.
- Nilai barang yang masuk gudang WIP/FG = biaya produksi aktual yang sudah terhitung sampai saat itu.
- Berlaku hanya di Jakarta.

## Hubungan dengan modul lain
- **Masuk**: Work Order, routing, jadwal, dan bon pengambilan dari PPIC (007); bahan yang diserahkan
  Warehouse dan gudang WIP/FG (003); daftar mesin, tarif mesin per jam, dan workstation (002); tarif
  tenaga kerja dan persentase overhead dari Settings (002).
- **Keluar**: progres dan kendala ke PPIC (007); bon simpan ke Warehouse (003) setelah persetujuan PPIC;
  barang jadi yang masuk FG memicu PPIC melapor ke Sales (005); angka produksi, reject, dan layar
  lantai pabrik ke Dashboard (011); **biaya produksi aktual** sebagai nilai barang jadi dan HPP aktual
  ke Accounting (010).

## Di luar cakupan
- Inspeksi mutu terperinci (SPC, NCR), instruksi kerja langkah demi langkah dan as-built record,
  OEE, absensi/jam kerja per operator individual, pencetakan label barcode, pengembalian sisa bahan
  dan rework (pada rilis pertama kekurangan bahan ditangani lewat bon pengambilan tambahan dari PPIC).

## Pertanyaan terbuka
- **Tarif tenaga kerja per jam**: usul satu tarif standar di Settings (bisa diubah), dipakai untuk semua
  operator. Atau tarif berbeda per workstation / per jabatan?
- **Pembebanan overhead pabrik**: usul persentase dari biaya langsung (material + tenaga kerja + mesin),
  diisi di Settings; hanya komponen overhead dan administrasi, karena depresiasi dan perawatan sudah
  ada di tarif mesin.
- **Layar lantai pabrik**: usul dibuka dengan login (semua peran bisa membuka, mode layar penuh untuk TV).
  Atau perlu tautan khusus tanpa login supaya TV di lantai pabrik tidak perlu masuk akun?
- **Barang jadi bernilai biaya aktual**: pencatatan stok FG per project (bukan per part master) akan
  diatur di spec, karena produknya pesanan custom.

## Keputusan
- 2026-10-09: PRD ditulis dari PRD induk §4.8 dan keputusan PPIC (WO per sub-assy, bon pengambilan oleh
  PPIC, PPIC tanpa approval kecuali yang diberikan kepada Production).
- 2026-10-09: Production (satu peran) yang mencatat progres aktual dan melaporkannya ke PPIC.
- 2026-10-09: Kekurangan bahan = bon pengambilan tambahan dari PPIC; pengembalian sisa bahan dan rework
  belum dilacak pada rilis pertama.
- 2026-10-09: **Nilai barang jadi dihitung lengkap** (material + tenaga kerja + mesin + overhead),
  bukan hanya material.
- 2026-10-09: **Layar lantai pabrik masuk rilis pertama** agar semua orang bisa melihat WIP yang sedang
  berlangsung.
- 2026-10-09: Laporan harian terhitung otomatis, ditutup oleh Production, **disetujui PPIC**.
