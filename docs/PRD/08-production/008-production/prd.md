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
| PPIC | Merilis Work Order, menerima laporan progres dan kendala, menyusun ulang jadwal, **menyetujui laporan harian dan bon simpan**, mengisi **biaya overhead pabrik** tiap bulan, mengelola tautan layar lantai pabrik | Jakarta |
| Warehouse | Menyerahkan bahan sesuai bon pengambilan, **menerima barang jadi** ke gudang | Jakarta |
| Sales | Menerima kabar "siap dikirim" lewat PPIC (tidak bekerja di modul ini) | Cabang sendiri |
| Siapa pun dengan tautan layar | Melihat layar lantai pabrik (WIP yang sedang berlangsung) **tanpa login** | Hanya baca |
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
- **Tarif tenaga kerja per jabatan dan per workstation**: daftar jabatan operator (mis. operator las,
  operator mesin, helper, finishing) masing-masing punya tarif per jam. Sebuah workstation boleh
  memberi tarif berbeda untuk jabatan tertentu (mis. las di workstation khusus lebih mahal). Saat
  mencatat operasi, Production memilih jabatan dan jumlah orang (terisi awal dari routing PPIC).
- **Biaya overhead pabrik — diisi PPIC tiap bulan**: layar sederhana berisi **daftar komponen overhead
  standar yang sudah tersedia** (sewa pabrik, listrik & air umum, supervisi produksi, QC, perawatan
  umum, kebersihan & K3, asuransi, penyusutan bangunan, dan lainnya yang bisa ditambah). PPIC cukup
  mengisi **nominal bulanan** tiap komponen; basis pembebanannya (per jam mesin, per jam tenaga kerja,
  atau % dari biaya langsung) sudah terpilih otomatis dan bisa diubah. Sistem langsung menampilkan
  **tarif overhead per jam** dan contoh pembebanan pada satu WO, supaya hasilnya mudah dicek.
- **Layar lantai pabrik (andon)**: tampilan layar besar, hanya baca, untuk semua orang melihat WIP yang
  sedang berlangsung — WO aktif per mesin/workstation, progres, status mesin (jalan / berhenti /
  kendala), target vs aktual hari ini, dan WO yang terhambat. **Dibuka lewat tautan khusus tanpa
  login** (cocok untuk TV di lantai pabrik) dan **diperbarui secara real time** tanpa menyegarkan
  halaman. PPIC bisa membuat, mengganti, dan mencabut tautan.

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
- **Biaya produksi aktual** per WO = material + tenaga kerja + mesin + overhead pabrik, dengan:
  - *material*: bon pengambilan yang disetujui × harga Inventory;
  - *tenaga kerja*: jam aktual × jumlah orang × tarif jabatan (tarif workstation bila ada, jika tidak
    tarif dasar jabatan);
  - *mesin*: jam mesin aktual × tarif per jam mesin dari master;
  - *overhead*: untuk tiap komponen overhead, tarif per jam (atau persen) × basis aktual WO.
  Biaya barang reject ditanggung barang baik (dibagi qty baik). Tarif mesin dari master sudah memuat
  depresiasi mesin, perawatan mesin, dan energi mesin, sehingga komponen overhead tidak memuat itu lagi.
- **Tarif overhead per jam** = nominal bulanan komponen ÷ jam basis normal bulan itu (jam mesin
  terjadwal atau jam tenaga kerja langsung terjadwal dari master & pengaturan PPIC). Dihitung dari jam
  normal agar tarif stabil; overhead yang tidak terserap WO tampil terpisah di laporan biaya dan tidak
  dibebankan ke WO.
- **Tautan layar lantai pabrik**: berisi kode rahasia, hanya baca, hanya menampilkan data operasional
  (WO, progres, status mesin) dan **tanpa biaya, harga, atau data customer**. Dapat dicabut atau diganti
  PPIC kapan saja; tautan lama langsung tidak berlaku.
- Nilai barang yang masuk gudang WIP/FG = biaya produksi aktual yang sudah terhitung sampai saat itu.
- Berlaku hanya di Jakarta.

## Hubungan dengan modul lain
- **Masuk**: Work Order, routing, jadwal, dan bon pengambilan dari PPIC (007); bahan yang diserahkan
  Warehouse dan gudang WIP/FG (003); daftar mesin, tarif mesin per jam, dan workstation (002); daftar
  jabatan beserta tarif per jam (dan tarif khusus per workstation) serta komponen overhead pabrik dari
  Master Data & Settings (002), yang diisi PPIC.
- **Keluar**: progres dan kendala ke PPIC (007); bon simpan ke Warehouse (003) setelah persetujuan PPIC;
  barang jadi yang masuk FG memicu PPIC melapor ke Sales (005); angka produksi, reject, dan layar
  lantai pabrik ke Dashboard (011); **biaya produksi aktual** sebagai nilai barang jadi dan HPP aktual
  ke Accounting (010).

## Di luar cakupan
- Inspeksi mutu terperinci (SPC, NCR), instruksi kerja langkah demi langkah dan as-built record,
  OEE, absensi/jam kerja per operator individual, pencetakan label barcode, pengembalian sisa bahan
  dan rework (pada rilis pertama kekurangan bahan ditangani lewat bon pengambilan tambahan dari PPIC).

## Pertanyaan terbuka
- **Komponen overhead standar**: usul daftar awal — sewa pabrik, listrik & air umum, supervisi produksi,
  QC, perawatan umum, kebersihan & K3, asuransi, penyusutan bangunan. Ada yang perlu ditambah/dikurangi?
- **Overhead tidak terserap**: usul tampil sebagai baris tersendiri di laporan biaya dan tidak
  dibebankan ke WO (bukan ke barang jadi). Setuju?
- **Barang jadi bernilai biaya aktual**: stok FG dicatat **per project** (bukan per part master) karena
  produknya custom — detail teknis diatur di spec.

## Keputusan
- 2026-10-09: PRD ditulis dari PRD induk §4.8 dan keputusan PPIC (WO per sub-assy, bon pengambilan oleh
  PPIC, PPIC tanpa approval kecuali yang diberikan kepada Production).
- 2026-10-09: Production (satu peran) yang mencatat progres aktual dan melaporkannya ke PPIC.
- 2026-10-09: Kekurangan bahan = bon pengambilan tambahan dari PPIC; pengembalian sisa bahan dan rework
  belum dilacak pada rilis pertama.
- 2026-10-09: **Nilai barang jadi dihitung lengkap** (material + tenaga kerja + mesin + overhead),
  bukan hanya material.
- 2026-10-09: **Layar lantai pabrik masuk rilis pertama**, dibuka lewat **tautan tanpa login**, tampil
  **real time**, tanpa data biaya/harga/customer; PPIC mengelola tautan.
- 2026-10-09: Laporan harian terhitung otomatis, ditutup oleh Production, **disetujui PPIC**.
- 2026-10-09: **Tarif tenaga kerja berbeda per jabatan dan per workstation.**
- 2026-10-09: **Overhead pabrik diisi PPIC tiap bulan** lewat daftar komponen standar (cukup isi nominal,
  basis pembebanan terpilih otomatis, tarif per jam langsung terlihat).
- 2026-10-09: Stok barang jadi dicatat per project (pesanan custom).
