# PRD — 009 Purchase

Status: **Draft**

Modul: 09-purchase · Rujukan: [PRD induk §4.9](../../../PRD.md) · Hulu: [PRD PPIC](../../07-ppic/007-ppic/prd.md) · Hilir: PRD Accounting (10)

## Tujuan
Purchasing membeli part dan material dengan cara yang terkontrol: kebutuhan masuk (dari PPIC, dari
cabang, atau dibuat sendiri), vendor mengirim PDF quotation lewat tautan, penawaran dibandingkan
bersama riwayat harga sebelumnya, vendor dipilih, PO disetujui Purchasing Manager, barang diterima
Warehouse di lokasi yang meminta, dan tagihan vendor (AP) tercatat otomatis di Accounting.
**Proses pembelian (penawaran, PO, approval) hanya di kantor pusat**; barang dikirim vendor langsung ke
gudang yang meminta — pusat untuk kebutuhan PPIC, gudang cabang untuk kebutuhan cabang.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Purchasing | Membuat dan memproses request, meminta penawaran dan negosiasi, memilih vendor, membuat PO, menutup order, meminta vendor mengganti barang kurang/reject | Pusat (Jakarta) |
| Purchasing Manager | Semua yang dilakukan Purchasing + **menyetujui atau menolak PO** | Pusat |
| PPIC | Menghasilkan Purchase Request dari MRP (modul 007) dan dari stok minimum; melihat status pembelian | Jakarta |
| Warehouse (tiap cabang) | Membuat **permintaan pembelian untuk cabangnya** ke Purchasing pusat; mencatat penerimaan barang dari vendor per nomor PO yang dikirim ke gudangnya, mencatat kurang/reject, mencatat retur barang reject ke vendor | Cabang sendiri |
| Vendor (pihak luar) | **Hanya melampirkan PDF quotation** lewat tautan khusus **tanpa login** | Hanya tautan miliknya |
| Accounting | Menerima tagihan vendor (AP) dari order yang ditutup | Pusat (pembelian dilakukan pusat) |
| Superadmin | Semua | Semua |

## Alur
```
Kebutuhan masuk: PPIC (MRP / stok minimum) · Warehouse cabang (kebutuhan cabang) · Purchasing sendiri
  → Request: Waiting for Request  (tercatat lokasi tujuan: gudang pusat atau gudang cabang peminta)
  → Purchasing memilih vendor → sistem membuat tautan per vendor → On Process Request
  → Vendor hanya melampirkan PDF quotation lewat tautan
  → Sistem membaca PDF menjadi harga per item, lead time, termin (Purchasing meninjau & mengoreksi)
  → Tabel perbandingan + riwayat harga sebelumnya untuk part yang sama + ringkasan & saran
  → (bila perlu) Minta Negosiasi → tautan baru → vendor melampirkan PDF baru → Negotiation
  → Purchasing memilih penawaran → Request: Done → membuat PO (lokasi kirim = lokasi tujuan request)
  → PO: Created → Waiting for Approval → (Purchasing Manager) Approved → Sent to Vendor
  → Barang datang di gudang tujuan → Warehouse gudang itu mencatat penerimaan:
        semua diterima → All Received          ada yang kurang/reject → Partial
                                                  → Purchasing meminta vendor mengganti (+ tanggal jatuh tempo)
                                                  → vendor mengirim ulang dengan PO yang sama → All Received
  → Purchasing: Close Order → tagihan vendor (AP) tercatat di Accounting
```
- **Request**: Waiting for Request → On Process Request → Negotiation → Done.
- **PO**: Created PO → Waiting for Approval → Approved → Sent to Vendor → Partial / All Received → Closed (AP).

## Fitur
- **Request pembelian**: daftar kebutuhan; yang dari PPIC muncul di *Waiting for Request* dengan nama
  project dan tanggal butuh, yang dari cabang dengan nama cabang peminta. Setiap request menyimpan
  **lokasi tujuan** (gudang pusat atau gudang cabang). Purchasing juga bisa membuat sendiri. Part dan vendor dipilih dari master;
  **part atau vendor baru boleh ditambahkan langsung** dan otomatis masuk ke master.
- **Permintaan penawaran lewat tautan**: untuk setiap request, Purchasing memilih satu atau beberapa
  vendor, sistem membuat **tautan khusus per vendor** (tanpa login). Di tautan itu vendor melihat daftar
  item dan qty, lalu **cukup melampirkan PDF quotation** (tanpa mengisi harga). Tautan berlaku 7 hari
  secara default dan bisa diperpanjang atau dicabut Purchasing.
- **Pembacaan PDF quotation**: sistem membaca PDF menjadi harga satuan per item, lead time, dan termin.
  Hasilnya ditandai sebagai **hasil baca**, Purchasing meninjau dan mengoreksi bila perlu, dengan PDF
  tampil berdampingan. (Di prototipe ini pembacaan berupa simulasi; pembaca PDF sungguhan menggantikan
  isinya saat backend tersedia, tanpa mengubah alur.)
- **Riwayat harga part**: untuk setiap part tampil riwayat pembelian sebelumnya — tanggal, vendor, nomor
  PO, harga satuan, qty — beserta harga terendah, tertinggi, dan rata-rata 12 bulan serta grafik tren.
  Riwayat ini muncul di tabel perbandingan, di halaman PO, dan bisa dibuka dari detail part.
- **Perbandingan penawaran**: tabel per item dan per vendor — harga termurah, total, lead time, termin,
  serta **selisih terhadap harga terakhir dan rata-rata riwayat** — dengan **ringkasan dan saran**.
  Saran hanya bantuan; Purchasing yang memutuskan.
- **Negosiasi**: Purchasing meminta negosiasi, sistem membuat tautan baru untuk vendor yang dipilih;
  penawaran baru dibandingkan dengan yang lama.
- **Pilih penawaran dan buat PO**: Purchasing memilih vendor (boleh berbeda per item; satu PO dibuat
  untuk tiap vendor terpilih).
- **PO**: nomor otomatis, layout dokumen seperti quotation dan surat jalan dengan judul *Purchase
  Order*, memuat data request. Harga mengikuti penawaran terpilih tetapi bisa diedit. Purchasing mengisi
  waktu pengiriman, **lokasi kirim (otomatis = lokasi tujuan request: gudang pusat atau gudang cabang
  peminta)**, termin pembayaran, dan PIC gudang tujuan. PPN dan
  diskon opsional. Nama Purchasing dan Purchasing Manager tercetak di bawah PO.
- **Perbandingan harga sebelum PO disetujui**: untuk tiap part tampil harga Inventory saat ini (rata-rata),
  harga beli terakhir, harga PO baru, selisihnya dalam persen, dan **proyeksi harga rata-rata** bila PO ini
  diterima. Selisih besar diberi peringatan. Purchasing bisa menyesuaikan harga PO atau memakai tombol
  **Request Price Revision** yang membuka email ke vendor untuk meminta harga dikembalikan seperti sebelumnya.
- **Approval PO**: Purchasing Manager menyetujui atau menolak (dengan alasan; PO kembali ke Created).
- **Kirim PO ke vendor**: membuka email ke vendor dengan PDF PO; status menjadi *Sent to Vendor*.
- **Penerimaan barang (Goods Receipt)**: Warehouse **gudang tujuan PO** memilih nomor PO, mengisi qty
  diterima baik, kurang, dan reject (dengan alasan). Boleh beberapa kali penerimaan untuk satu PO.
- **Minta penggantian ke vendor**: dari PO berstatus Partial, Purchasing menampilkan semua barang kurang
  dan reject, memilih tindakan (kirim kekurangan, ganti barang reject) dan tanggal jatuh tempo, lalu
  mengirim email ke vendor.
- **Retur barang reject ke vendor**: Warehouse mencatat barang reject yang dikembalikan; stok reject
  berkurang dan tercatat siapa yang mengantar.
- **Close Order**: setelah All Received, Purchasing menutup order dan **tagihan vendor (AP)** otomatis
  tercatat di Accounting.

## Aturan bisnis
- Proses pembelian (penawaran, PO, approval, close order) hanya di pusat. **Barang diterima di gudang
  tujuan request**: kebutuhan PPIC otomatis ke gudang pusat (Jakarta); kebutuhan cabang ke gudang
  cabang peminta. Hanya Warehouse gudang tujuan (atau Superadmin) yang bisa mencatat penerimaan PO itu.
- Request wajib memuat minimal satu part dengan qty > 0; vendor wajib dipilih sebelum tautan dibuat.
- Tautan vendor berisi kode rahasia, hanya untuk satu request dan satu putaran penawaran, tidak
  menampilkan data vendor lain, harga Inventory, atau data customer. Berlaku 7 hari (default), bisa
  diperpanjang atau dicabut Purchasing.
- Harga hasil baca PDF wajib ditinjau Purchasing sebelum bisa dipakai membuat PO.
- Riwayat harga dibentuk dari PO yang sudah diterima (harga PO per part per vendor).
- Penawaran vendor tidak mengubah apa pun sampai Purchasing memilihnya; PO yang dibuat tidak bisa
  melampaui qty request.
- Setiap PO butuh persetujuan Purchasing Manager sebelum bisa dikirim ke vendor. PO yang sudah
  *Approved* tidak bisa diubah (hanya dibatalkan dengan alasan).
- Penerimaan hanya untuk PO berstatus *Sent to Vendor* atau *Partial*; qty baik + kurang tidak boleh
  melebihi sisa PO. **Hanya qty baik yang masuk stok**, dengan harga PO; reject masuk gudang reject
  tanpa nilai.
- Barang yang masuk menggeser harga Inventory dengan rata-rata bergerak (aturan stok yang sudah
  berlaku) dan memperbarui harga beli terakhir.
- Barang yang dibeli untuk sebuah project otomatis **dicadangkan untuk project itu** saat diterima.
- Close Order hanya setelah semua qty PO diterima baik, atau dengan keputusan **Close dengan kekurangan**
  (alasan wajib); AP dihitung dari qty yang benar-benar diterima baik × harga PO, ditambah PPN dan
  dikurangi diskon bila ada, dengan termin pembayaran dari PO.
- PO yang sudah dikirim tidak bisa dihapus; hanya dibatalkan dengan alasan, dan hanya bila belum ada
  penerimaan.
- Semua perubahan tercatat (siapa, kapan, apa).

## Hubungan dengan modul lain
- **Masuk**: Purchase Request dan tanggal butuh dari PPIC (007, hasil MRP dan stok minimum) dan dari
  Warehouse cabang (kebutuhan cabang); part,
  supplier, dan harga dari Master Data (002); harga Inventory dan stok dari Inventory (003).
- **Keluar**: barang masuk dan reject ke gudang tujuan di Warehouse/Inventory (003); status "PO datang" kembali ke PPIC
  agar MRP memperhitungkannya (007); tagihan vendor (AP) ke Accounting Jakarta (010); pengeluaran
  pembelian ke Dashboard (011).

## Di luar cakupan
- Pembayaran ke vendor (ada di Accounting), penilaian vendor dan
  Vendor 360 (riwayat vendor secara keseluruhan), kontrak/harga tetap berkala, proses pembelian di cabang
  (cabang hanya meminta dan menerima barang),
  kurs mata uang asing.

## Pertanyaan terbuka
- **Batas selisih harga yang memicu peringatan** saat PO dibandingkan dengan harga Inventory dan riwayat:
  usul 5%, dapat diubah di Settings.
- **Satu PO per vendor** bila item dibagi ke beberapa vendor: usul ya (otomatis dipisah).
- **Close dengan kekurangan**: usul boleh dengan alasan, AP dihitung dari qty yang diterima.
- **Kriteria saran perbandingan**: usul dua saran saja — termurah secara total dan tercepat — tanpa
  skor gabungan.
- **Siapa di cabang yang boleh membuat permintaan pembelian**: usul Warehouse cabang (dan Superadmin);
  Sales cabang meminta lewat Warehouse cabangnya.
- **PDF quotation yang tidak terbaca**: usul Purchasing mengisi harga secara manual dengan PDF tampil
  berdampingan.

## Keputusan
- 2026-10-09: PRD ditulis dari PRD induk §4.9 dan keputusan sebelumnya: semua pembelian lewat pusat,
  part/vendor baru boleh ditambah dari request, penawaran lewat tautan tanpa login dengan perbandingan
  otomatis (bukan membaca PDF), approval PO oleh Purchasing Manager, kirim lewat email, Close Order
  menghasilkan AP.
- 2026-10-09: **Vendor hanya melampirkan PDF quotation** (tidak mengisi harga); sistem membaca PDF dan
  Purchasing meninjau hasilnya (di prototipe: simulasi).
- 2026-10-09: **Barang diterima di gudang tujuan request**: kebutuhan PPIC → gudang pusat; kebutuhan
  cabang → gudang cabang peminta. Proses pembelian tetap di pusat. Menggantikan aturan sebelumnya
  "barang dari supplier hanya masuk di Jakarta, cabang lewat transfer".
- 2026-10-09: **Riwayat harga** sebelumnya per part ditampilkan untuk perbandingan.
- 2026-10-09: Tautan vendor default 7 hari, bisa diperpanjang Purchasing.
