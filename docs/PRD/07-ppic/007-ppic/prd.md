# PRD — 007 PPIC

Status: **Disetujui**

Modul: 07-ppic · Rujukan: [PRD induk §4.7](../../../PRD.md) · Rumus: [referensi-ppic.md](../../../referensi-ppic.md)

## Tujuan
PPIC menerjemahkan **pesanan custom (SO jalur Engineering)** menjadi rencana produksi yang bisa
dieksekusi: material apa yang dibutuhkan, urutan proses & mesin, kapan harus dibeli dan dikerjakan,
lalu mengikuti progresnya sampai barang jadi siap dikirim. Produk yang sering berulang disimpan di
**Library Produk** supaya BOM dan routing tidak dibuat dari nol setiap kali.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| PPIC | Semua kerja di modul ini: Order Request, BOM, Library, Routing, MRP, jadwal, Work Order, bon pengambilan, Inventory Control, laporan project. Bekerja langsung, **tanpa approval atas pekerjaannya sendiri**; PPIC yang menyetujui laporan harian dan bon simpan dari Production | Jakarta (pabrik) |
| Production | Melihat dan mengerjakan Work Order yang dirilis, menerima bahan (modul 08) | Jakarta |
| Warehouse | Menyetujui bon pengambilan barang (stok berkurang) dan menerima barang jadi | Jakarta |
| Purchasing | Menerima Purchase Request hasil MRP (modul 09) | Pusat |
| Sales | Melihat progres project dan menerima laporan "barang jadi siap kirim" | Cabang sendiri |
| Superadmin | Semua | Semua |

## Alur
```
SO jalur Engineering dikonfirmasi ("Di PPIC")
  → Order Request (antrean PPIC)
  → PPIC menyiapkan BOM: pilih produk dari Library, atau buat baru dari daftar material estimasi Engineering
  → Routing (operasi, mesin/workstation, waktu setup & per unit)
  → MRP: cek stok → stok cukup dicadangkan untuk project → kekurangan jadi Purchase Request ke Purchasing
  → Jadwal & beban mesin (peringatan overload)
  → Rilis Work Order per sub-assy → bon pengambilan → Warehouse menyetujui (stok berkurang)
  → Production mengerjakan (modul 08) → barang jadi disimpan ke gudang FG
  → PPIC melapor ke Sales: siap dikirim → Sales membuat surat jalan (modul 005)
```
- **Order Request**: Baru → BOM disiapkan → MRP selesai → Siap produksi → Dalam produksi → Selesai.
- **Work Order**: Created → Released → In Progress → Done → Closed.

## Fitur
- **Order Request**: daftar SO yang masuk ke PPIC dengan data pesanan, PO customer, gambar dan daftar
  material hasil estimasi Engineering.
- **BOM multi-level** (tiga level: produk → sub-assy → part): kode, deskripsi, satuan, qty per induk,
  tipe *buat sendiri / beli / phantom*, scrap %, lead time, supplier. Tampil sebagai pohon yang bisa
  dibuka-tutup dan diedit. Revisi baru menonaktifkan revisi lama.
- **Library Produk**: kumpulan produk berulang, masing-masing berisi BOM + routing standar.
  Bisa **dipakai ulang** untuk order baru (disalin ke order, lalu disesuaikan qty/variasi) dan bisa
  **disimpan dari order** yang sudah dibuat ("simpan ke library"). Produk di library punya revisi
  dan bisa dinonaktifkan.
- **Routing**: urutan operasi per sub-assy; tiap operasi memilih mesin/workstation dari master,
  mengisi waktu setup dan waktu per unit, jumlah operator. Dihitung otomatis: jam beban, hari kerja,
  proses bottleneck.
- **MRP**: kebutuhan kotor (BOM × qty order, dengan scrap) dikurangi stok yang ada dan PO yang akan
  datang, ditambah safety stock. Hasilnya daftar kekurangan beserta **tanggal PO paling lambat**
  (tanggal butuh dikurangi lead time). Tombol **Buat Purchase Request** untuk yang kurang.
- **Reservasi stok**: part yang tersedia dicadangkan untuk project itu agar tidak terpakai order lain.
- **Jadwal & beban mesin**: tampilan Gantt per project dan beban per mesin (jam beban ÷ kapasitas
  tersedia), dengan peringatan bila di atas 100% dan indikator target 80–85%.
- **Work Order**: dibuat per sub-assy dari routing, nomor otomatis, diteruskan ke Production, ada
  pelacakan status dan riwayat perubahan.
- **Bon pengambilan barang**: dibuat PPIC dari kebutuhan material WO; Warehouse menyetujui.
- **Inventory Control**: set stok minimum per part per cabang; peringatan stok hampir habis dengan
  pintasan ke Purchase Request; pantauan barang jadi (aktual vs target harian).
- **Biaya overhead pabrik & tautan layar lantai pabrik** (bagian dari Production, diisi/dikelola PPIC):
  mengisi nominal overhead per bulan, membuat/mencabut tautan layar TV tanpa login. Lihat PRD Production.
- **Alur per Project**: satu halaman per SO berisi posisi material dan progres tiap tahap, daftar
  WO, kendala; interaktif dan bisa dicetak PDF.

## Aturan bisnis
- Hanya SO jalur Engineering yang masuk PPIC; SO jalur Customer dipenuhi langsung dari gudang.
- BOM dan routing dibuat **per order**. Library hanya sumber salinan: mengubah library **tidak**
  mengubah order yang sudah berjalan (order menyimpan salinannya).
- Qty kotor mengikuti metode di Settings PPIC: *kali* (`net × (1 + scrap)`) atau *yield*
  (`net ÷ (1 − scrap)`). Satu metode untuk seluruh perusahaan.
- MRP: `net = kotor − stok − PO datang + safety stock`; pembulatan ke kelipatan pembelian bila ada.
- Stok cadangan hanya bisa dipakai project pemiliknya; cadangan dilepas bila SO dibatalkan.
- Bon pengambilan yang disetujui Warehouse mengurangi stok dan nilainya (harga Inventory); tidak bisa
  melebihi stok (ditolak).
- Beban mesin di atas 100% = overload; di bawah sekitar 60% = kurang terpakai.
- PPIC tidak memerlukan approval atas pekerjaannya sendiri; PPIC menyetujui laporan harian dan bon simpan dari Production. Semua perubahan tercatat (siapa, kapan, apa).
- Berlaku hanya di Jakarta.

## Hubungan dengan modul lain
- **Masuk**: SO jalur Engineering dari Sales (005); daftar material, gambar, dan HPP dari estimasi
  Engineering (006); stok, harga, dan gudang FG dari Inventory & Warehouse (003); mesin/workstation,
  part, dan pengaturan PPIC dari Master Data & Settings (002).
- **Keluar**: Purchase Request ke Purchasing (009); Work Order dan bon pengambilan ke Production
  (008) dan Warehouse; laporan "siap dikirim" ke Sales (005); angka produksi ke Dashboard (011).

## Di luar cakupan
- Cutplan dan nesting, OEE terperinci, takt time dan line balancing, penjadwalan otomatis
  (rilis pertama hanya jadwal manual + beban mesin), time study, ECN/perubahan teknik formal.

## Pertanyaan terbuka
- **Mencocokkan item SO dengan produk library**: usul dipilih manual oleh PPIC saat membuka Order Request.
- **Barang jadi**: usul terikat ke project/SO (bukan stok FG umum), karena produknya pesanan custom.
- **Variasi produk library** (misalnya panjang berbeda): usul salin lalu ubah, tanpa parameter otomatis.
- **Mulai lebih awal**: usul WO sub-assy yang materialnya sudah ada boleh dirilis lebih dulu walau
  sub-assy lain masih menunggu pembelian.

## Keputusan
- 2026-10-09: Library produk berulang masuk **rilis pertama** (bukan fase 2).
- 2026-10-09: BOM tiga level; routing diisi PPIC (tanpa time study); MRP dengan reservasi stok;
  Work Order per sub-assy; bon pengambilan dibuat PPIC dan disetujui Warehouse.
- 2026-10-09: Jadwal rilis pertama = manual + beban mesin dengan peringatan overload (tanpa
  penjadwalan otomatis). PPIC bekerja langsung tanpa approval.
- 2026-10-09: Jalur SO Customer tidak melewati PPIC (diasumsikan, tidak dijawab eksplisit).
- 2026-10-09: Empat usul di Pertanyaan terbuka disetujui (jadi aturan).
