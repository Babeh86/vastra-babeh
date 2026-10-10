# PRD — Ozwals ERP

Status: **v0.3 — disetujui** (9 Okt 2026). Disinkronkan dengan keputusan rinci PRD 007–011.
Tanda `(+)` = tambahan dari saya yang tidak ada di permintaan asli; coret bila tidak perlu.

## 1. Visi

ERP untuk perusahaan **manufaktur + trading part** dengan 3 cabang: **Jakarta** (pusat +
pabrik, satu-satunya lokasi produksi), **Surabaya** dan **Medan** (gudang jual).
Dua jalur bisnis:

- **Jalur Customer** — jual part dari stok cabang (+ jasa) → kirim → tagih.
- **Jalur Engineering** — pekerjaan custom: estimasi HPP → penawaran → PPIC →
  produksi → gudang FG → kirim → tagih.

Prinsip UI/UX: minimalis, enterprise tapi elegan, ikon menarik (Phosphor), **semua kartu
dan baris bisa diklik**, alur pendek (maks. 3 langkah untuk aksi utama), aksi utama lewat
pop-up/side-peek bukan pindah halaman. Dua bahasa (id/en). Mata uang IDR, PPN 11%.

## 2. Bentuk produk

Prototipe **tanpa backend** (mock server MSW, kontrak API nyata) untuk demo & quotation;
UI tidak ditulis ulang saat backend nyata masuk. Konsekuensi untuk fitur yang butuh sistem
luar:

| Kebutuhan | Bentuk di prototipe |
|---|---|
| Kirim email (quotation, PO, reminder, request action) | Tombol membuka `mailto:` berisi penerima dari master data, subjek, isi ringkas. Status dokumen berubah saat tombol ditekan. |
| PDF (quotation, SJ, PO, invoice, opname, laporan project) | Layout cetak (`PrintSheet`) → "Cetak / Simpan PDF" lewat browser. |
| Vendor kirim penawaran via link | Halaman **publik tanpa login** di aplikasi yang sama: vendor hanya mengunggah PDF quotation. |
| "Baca PDF vendor, buat rangkuman" | Pembacaan PDF **disimulasikan** (hasil baca ditinjau & dikoreksi Purchasing) → tabel perbandingan + riwayat harga + saran. |
| Notifikasi email (stok minimum, jatuh tempo, request transfer) | Pusat notifikasi dalam aplikasi + log "email terkirim". |
| Upload jpg/dwg/xlsx/pdf | Simpan nama, ukuran, tipe; preview hanya gambar. |

## 3. Peran & izin

Semua peran memakai shell/menu yang sama; perbedaannya menu yang tampil dan tombol yang
boleh ditekan. Izin berkode `domain.object.action`; penolakan selalu dari "server".

| Peran | Akses utama | Approval yang dipegang |
|---|---|---|
| Superadmin | semua; bisa mengubah dokumen/status/setting apa pun (override, tercatat di audit) | tidak masuk rantai approval, tapi boleh menggantikan approver mana pun |
| Sales (per cabang) | Quotation, SO, Deliveries, Return — dokumen miliknya | — |
| Sales Manager (per cabang) | = Sales + semua dokumen penjualan cabangnya + laporan | diskon > batas Sales di cabangnya |
| Purchasing | Request, PO, Goods Receipt | — |
| Purchasing Manager | = Purchasing | PO |
| Engineering | Price Request, HPP | — |
| Engineering Manager | = Engineering | estimasi HPP |
| PPIC | Order Request, BOM, Library Produk, Routing, MRP, reservasi, jadwal & beban mesin, WO, bon pengambilan, Inventory Control, Project | laporan harian & bon simpan FG dari Production, re-planning |
| Production | Progress, kendala, hasil harian, bon simpan, terminal operator, layar lantai pabrik | — |
| Warehouse (per cabang) | Stock in/out, FG, transfer, opname, goods receipt, picking SJ, bon pengambilan | bon pengambilan |
| Accounting (per cabang) | AR cabangnya, invoice, reimbursement, laporan cabangnya | reimbursement |
| Accounting pusat (Jakarta) | = Accounting cabang + AR semua cabang + AP seluruh perusahaan | reimbursement |

Setiap user terikat ke **satu cabang** (Superadmin: semua). **Sales, Sales Manager, Warehouse, dan
Accounting ada di setiap cabang** dan hanya bekerja dengan dokumen cabangnya; **Accounting pusat
(Jakarta) mengendalikan AR semua cabang dan memegang seluruh AP**. **Purchasing hanya ada di kantor
pusat (Jakarta)**: semua proses pembelian lewat pusat; barang dikirim vendor ke gudang yang meminta
(pusat untuk kebutuhan PPIC, gudang cabang untuk kebutuhan cabang) dan **diterima di gudang tujuan
itu**. Cabang juga tetap bisa diisi lewat transfer. PPIC, Production, dan Finish Good Warehouse hanya
ada di Jakarta; Surabaya & Medan hanya stok jual + transfer. Reimbursement bisa diajukan semua peran.

## 4. Modul

Notasi: **Layar** · *Status* · Aturan.

### 4.1 Master Data
**Layar**: Part · Jasa · Customer · Supplier/Vendor · Mesin & Workstation · `(+)` Jabatan operator
& tarif · User · Role & Permission · Cabang/Gudang/Lokasi · `(+)` Satuan (UoM) · `(+)` Kategori part ·
`(+)` Jenis material.
- Part: kode, nama, kategori, UoM, material, harga beli terakhir, harga Inventory, harga
  jual, min qty per cabang, lead time, supplier utama, gambar. Detail part menampilkan stok per
  cabang, **stok tercadang per project**, dan **riwayat harga beli** (terendah/tertinggi/rata-rata
  12 bulan).
- Jasa: kode, nama, satuan, harga.
- Customer/Supplier: nama, NPWP, alamat, kontak, email (dipakai `mailto:`), termin.
- Mesin/Workstation: kode, nama, cabang, jam kerja/hari, OEE/efisiensi, tarif/jam.
- `(+)` Jabatan operator: nama + tarif dasar/jam; **tarif khusus per workstation** untuk jabatan
  tertentu (dikelola PPIC, dipakai Engineering & Production).
- Semua master: CRUD + impor/ekspor CSV (`ImportWizard`, `ExportDialog`). Master yang sudah dipakai
  dokumen hanya bisa dinonaktifkan.

### 4.2 Settings
- Profil perusahaan (kop surat: logo, nama, alamat, kontak, NPWP, bank).
- **Penomoran** untuk: Quotation, SO, PO, Surat Jalan, Work Order, Batch/WS, Inventory,
  Bon Pengambilan, Bon Masuk, Invoice, `(+)` Purchase Request, `(+)` Stock Transfer,
  `(+)` Return, `(+)` Opname, `(+)` Goods Receipt, `(+)` Tagihan vendor (AP), `(+)` Invoice DP,
  `(+)` Nota kredit, `(+)` Reimbursement, `(+)` Laporan harian produksi. Pola bebas dengan token
  `{PREFIX}{YYYY}{YY}{MM}{BRANCH}{SEQ:n}`, reset urutan per bulan/tahun/tidak. Pratinjau nomor
  berikutnya.
- Diskon maks: Sales, Sales Manager. Sales melebihi batas → approval Sales Manager
  (puncak rantai approval). Sales Manager tidak boleh melebihi batasnya sendiri.
- Target penjualan per bulan (per sales dan total).
- PPIC: jam kerja/shift, hari kerja/bulan, default scrap %, metode gross (kali/yield),
  safety stock default, allowance %.
- Accounting: interval reminder jatuh tempo (H-7, H-3, H-0, H+…), default termin, rekening bank per
  cabang, kategori reimbursement + **batas nominal per kategori** (0 = tanpa batas), default % DP
  jalur Engineering.
- Purchase: batas selisih harga yang memicu peringatan (default 5%), masa berlaku tautan vendor
  (default 7 hari).
- Production: komponen **overhead pabrik** per bulan + basis pembebanannya (diisi PPIC); tarif per
  jam tampil otomatis.
- Engineering: default % indirect cost (overhead 10–15, admin 5, depresiasi 2, safety 1–2,
  maintenance 2–5).
- `(+)` Tema & nama aplikasi per klien (sudah ada: `VITE_THEME`).

### 4.3 Inventory
**Layar**: daftar stok seluruh perusahaan (Nama – Part No – Qty per cabang – Harga/pc
rata-rata – Nilai) · detail part (klik baris) dengan **histori pergerakan** (tanggal,
jenis, ref dokumen, dari/ke, qty, harga, oleh siapa).
- Sinkron dengan Master Data Part; Superadmin boleh tambah part langsung di sini.
- Filter cabang / kategori / di bawah min qty. `(+)` Kartu KPI: nilai stok, item di bawah
  minimum, item mati (tidak bergerak > N hari).
- **Satu harga untuk semua cabang** = harga Inventory perusahaan (rata-rata bergerak atas qty
  seluruh perusahaan). Harga **berubah saat ada barang masuk berharga dari pembelian di cabang mana
  pun** (bukan hanya pusat); keluar/transfer/retur/opname memakai harga saat itu. Harga ini patokan
  untuk barang yang dijual / di-invoice. Qty tetap per cabang. Stok reject dipisah tanpa nilai.
- **Reservasi per project**: stok yang dicadangkan PPIC tampil terpisah; **tersedia = qty −
  tercadang** (dipakai Ready/Indent di quotation dan MRP). Dilepas bila SO dibatalkan.
- **FG per project**: barang jadi terikat ke project/SO dan dinilai dengan **biaya produksi aktual**
  WO (008), bukan harga Inventory. Detail part juga menampilkan riwayat harga beli.

### 4.4 Warehouse
**Layar**: Stock In/Out · Stock Warehouse (barang beli) · Finish Good Warehouse (hasil
produksi, WIP/FG) · Warehouse Cabang & Stock Transfer · Stock Opname · Tugas (picking SJ,
goods receipt, bon pengambilan, bon simpan).
- Setiap pergerakan punya jenis: `PO_IN`, `SALES_OUT`, `PROD_ISSUE` (bon pengambilan),
  `PROD_RECEIPT` (bon simpan), `TRANSFER_OUT/IN`, `RETURN_IN`, `ADJUST` (opname),
  `(+)` `SCRAP`. Semua mencatat ref dokumen, oleh siapa, ke mana.
- Keluar ke customer / masuk dari vendor otomatis membuat **draft AR / AP** di Accounting. Barang
  dari supplier **diterima di gudang cabang peminta** (kebutuhan PPIC → pusat, kebutuhan cabang →
  gudang cabang); permintaan pembelian cabang dibuat Warehouse cabang ke Purchasing pusat.
- FG: tiap item punya status *WIP / Selesai* dan histori proses (WO, workstation).
- Transfer: *Requested → Approved → In Transit → Received*; bisa dibatalkan dengan alasan
  selama belum Received, stok kedua sisi kembali. Request transfer dari layar stok cabang
  lain (klik part → Request). Notifikasi ke cabang tujuan.
- Opname: pilih cabang + lokasi/kategori → snapshot → input hitung fisik (manual / scan) → selisih
  dihitung terhadap qty saat posting (dengan peringatan bila ada mutasi sejak snapshot) → approval
  Warehouse admin → posting `ADJUST` → cetak PDF. Status *Draft → Counting → Review → Posted*; gudang
  tidak dibekukan.
- **Layar tugas gudang** (per cabang): picking SJ (005), goods receipt PO (009), persetujuan bon
  pengambilan (007), penerimaan bon simpan FG (008), retur reject ke vendor (009).

### 4.5 Sales
**Layar**: Quotation · Sales Order · Deliveries · Sales Return · `(+)` Customer 360
(riwayat penawaran, SO, invoice, piutang per customer) · `(+)` Target vs Realisasi per sales.

**Quotation** — tombol Buat → pop-up pilih **Customer** atau **Engineering**.
- Nomor otomatis dari Settings. Kop = profil perusahaan; tanggal; pilih customer.
- Jalur Customer: baris part dari master (tampilkan **Ready {cabang}** / **Indent**),
  baris jasa dari master, baris **custom** (bebas, tanpa inventory). Qty ± per baris.
  Subtotal, diskon (opsional, cek batas peran), PPN 11% (opsional), total otomatis.
  T&C: lama indent, termin bayar, masa berlaku, lama pengerjaan. Footer nama sales +
  ucapan terima kasih.
- Jalur Engineering: form **Price Request** (file jpg/dwg/xlsx, qty, material, customer)
  → masuk ke Engineering. Setelah *Estimated*, Sales tekan **Proceed to Quotation** →
  body: item, qty, harga/pc, total; T&C: min order, delivery time, payment.
- *Status*: **Draft → Created → Negotiation → Closed (Won) / Lost / Deleted**.
  Jalur Engineering punya sub-status *Estimation On Process → Estimated* sebelum Draft.
  Save & Send: Created → Negotiation. Edit membuat **revisi** (nomor -R1, -R2) `(+)`.
  **Close wajib lampir PO customer** → otomatis membuat SO. Lost wajib alasan `(+)`.
  Deleted hanya untuk Draft; yang sudah terkirim ditutup sebagai Lost.

**Sales Order**
- Nomor otomatis; tab Customer / Engineering mengikuti asal quotation.
- Confirm → dialog "PO & Quotation sesuai?" **No** → kembali ke revisi quotation.
  **Yes** → jalur Customer: cek stok cabang (kurang → tawarkan transfer/indent) →
  *Waiting Warehouse*; jalur Engineering → kirim ke **PPIC Order Request**.
- *Status*: **Open → Confirmed → In Progress (PPIC/Warehouse) → Ready to Deliver →
  Delivered → Invoiced → Closed / Cancelled**. `(+)` Pengiriman parsial diizinkan.

**Deliveries (Surat Jalan)**
- Dibuat dari SO yang *Ready to Deliver* (barang disiapkan Warehouse). Nomor otomatis.
  Layout seperti quotation, judul **Surat Jalan**, footer pengirim/penerima/tanggal.
- *Status*: **Menunggu Konfirmasi → Picking (Warehouse) → Dalam Pengiriman → Diterima /
  Retur Part**. Pindah dari Dalam Pengiriman wajib **foto bukti + nama penerima**.
- Stok berkurang saat **Picking** selesai (barang keluar fisik); **Diterima** memicu draft AR.
  Untuk jalur Engineering, picking mengeluarkan **stok FG project** (biaya aktual), bukan tanpa
  pergerakan stok.

**Sales Return**
- Pilih nomor SJ → centang part + qty → alasan **Salah Part** (kembali ke stok + nilai)
  atau **Reject** (ke stok reject, tanpa nilai). Kekurangan dibuat SO baru manual
  (tombol pintas "Buat SO pengganti" `(+)`). Retur atas barang yang sudah di-invoice otomatis
  membuat **nota kredit** di Accounting (010).

### 4.6 Engineering
**Layar**: Price Request (kanban/tab per status) · Detail estimasi · `(+)` Drawing/revisi gambar
(`DrawingViewer`). (Library estimasi & ECN formal **di luar cakupan** rilis pertama.)
- *Status*: **Price Request → On Process → Waiting for Approval → Estimated → Done**
  (Done = sudah jadi SO & diteruskan ke PPIC). Permintaan bisa dari Sales **atau** dibuat
  Engineering sendiri. Status akhir yang dipakai: Price Request → On Process → Waiting Approval →
  Estimated → Quoted.
- **Estimated Part** (pop-up/halaman): per part ada file gambar.
  - Direct: Material (pilih dari inventory, tampil harga & stok, **peringatan stok kurang**),
    Labor (pilih **jabatan** dari master × jumlah orang × jam, tarif bisa diubah), Consumable →
    **Total 1**.
  - Indirect (% dari Total 1, default dari Settings, bisa diubah): Overhead, Admin,
    Depresiasi, Safety, Maintenance → **Total 2**.
  - **HPP = Total 1 + Total 2** (untuk keseluruhan qty job). **Engineering hanya menentukan HPP**:
    harga jual, qty, min order, delivery time ditentukan **Sales** di quotation (HPP/unit hanya
    acuan). Baris bisa ditambah/kurang, semua otomatis.
  - **Analisa gambar**: file gambar/CAD dianalisa menjadi saran material (di prototipe: simulasi);
    Engineering meninjau dan menyesuaikan sebelum HPP final.
  - Submit → Waiting for Approval → Eng. Manager approve/reject (alasan).
- Output ke PPIC: **BOQ** (daftar material + qty) + gambar.
- `(+)` **HPP estimasi vs biaya aktual**: setelah produksi selesai (008), estimasi menampilkan biaya
  produksi aktual sebagai pembanding (selisih per komponen).

### 4.7 PPIC
**Layar**: Order Request · BOM · **Library Produk** · Routing · MRP · Jadwal & beban mesin ·
Work Order · Bon Pengambilan · Inventory Control · Alur per Project.
- **Order Request**: hanya **SO jalur Engineering** (SO jalur Customer dipenuhi langsung dari
  gudang). Memuat data pesanan, PO customer, gambar, dan daftar material estimasi Engineering.
  PPIC menyiapkan BOM: pilih produk dari **Library Produk** atau buat baru dari material estimasi.
- **BOM** multi-level (`BomTree`, tiga level: produk → sub-assy → part): kode, deskripsi, UoM,
  qty per induk, tipe make/buy/phantom, scrap %, lead time, supplier. Gross = Net × (1+scrap) atau
  Net ÷ (1−scrap) sesuai Settings. Revisi lama nonaktif. **BOM & routing dibuat per order**;
  Library hanya sumber salinan.
- **Library Produk**: produk berulang (BOM + routing standar, berversi) yang bisa disalin ke order
  baru lalu disesuaikan.
- **Routing** (`RoutingFlow`): op, proses, mesin/workstation, setup (menit/batch), run
  (menit/unit), jumlah operator. Dihitung otomatis: jam beban, hari kerja, bottleneck.
- **MRP**: per item `Net = Gross − On Hand − PO datang + Safety`; offset lead time →
  tanggal PO paling lambat; bulatkan MOQ. Tombol **Buat Purchase Request** untuk item
  net > 0.
- **Reservasi stok**: part yang tersedia dicadangkan untuk project itu agar tidak terpakai order lain.
- **Jadwal & beban mesin**: jadwal **manual** + beban per mesin (jam beban ÷ kapasitas tersedia)
  dengan peringatan overload (>100%) dan indikator target 80–85%.
- **Work Order**: dibuat **per sub-assy** dari routing, nomor otomatis, diteruskan ke Production.
  *Status*: **Created → Released → In Progress → Done → Closed**; edit/delete tercatat (audit).
- **Bon Pengambilan**: dibuat PPIC dari kebutuhan material WO → **disetujui Warehouse** → stok & nilai
  berkurang.
- **Inventory Control**: set min qty per part/cabang; stok mendekati habis → notifikasi
  (in-app + log email) → pintasan Purchase Request. Monitor FG: actual vs target/hari.
  FG siap kirim → **Lapor ke Sales** (SO jadi Siap dikirim).
- **Alur per Project**: satu halaman per SO/project: posisi material tiap tahap,
  progress %, WO, kendala; interaktif, cetak PDF.
- PPIC juga mengisi **biaya overhead pabrik** bulanan dan mengelola **tautan layar lantai pabrik**
  (bagian Production 008).
- Fase 2 (tidak di rilis pertama): cutplan/nesting, OEE, takt/line balancing, CRP penuh, time study,
  penjadwalan otomatis. Referensi perhitungan disimpan di [referensi-ppic.md](referensi-ppic.md).

### 4.8 Production
**Layar**: Work Order saya · Terminal operator · Progres aktual vs rencana · Kendala mesin
(`StateTimeline`) · Hasil produksi harian · Biaya produksi aktual · **Layar lantai pabrik (andon)** ·
Bon Simpan FG.
- **Production adalah satu-satunya peran yang mencatat progres aktual** (mulai/jeda/selesai, qty baik
  & reject + alasan, jumlah operator). Waktu aktual & jumlah operator dari sini menjadi dasar biaya.
- Terima WO + bon pengambilan → ambil ke Warehouse. Kekurangan bahan ditangani lewat **bon
  pengambilan tambahan** dari PPIC.
- **Kendala mesin**: catat jenis + waktu mulai/selesai; mesin berstatus berhenti, WO terhambat →
  PPIC melihat & re-plan.
- **Hasil harian**: terhitung otomatis dari progres; Production menutup hari → **PPIC menyetujui**;
  laporan yang disetujui terkunci.
- **Biaya produksi aktual (lengkap)**: material + tenaga kerja + mesin + overhead ÷ qty baik → biaya
  per unit, dibanding HPP estimasi Engineering (selisih per komponen).
- **Tarif tenaga kerja per jabatan & per workstation** (dari master); **overhead pabrik diisi PPIC
  tiap bulan** lewat daftar komponen standar + basis pembebanan → tarif per jam otomatis.
- **Layar lantai pabrik (andon)**: tautan **tanpa login**, real time, hanya baca, tanpa data
  biaya/harga/customer; tautan dikelola PPIC.
- **Bon Simpan**: Production buat → PPIC setujui → Warehouse terima → masuk gudang WIP (sub-assy)
  atau FG (produk jadi) dengan **nilai biaya aktual**, tercatat **per project**.

### 4.9 Purchase
**Layar**: Purchase Request · Purchase Order · Goods Receipt · `(+)` Vendor 360
(riwayat PO, harga, ketepatan kirim) · Halaman publik vendor.
- **Request**: dari PPIC (MRP / stok minimum), dari **Warehouse cabang** (kebutuhan cabang), atau
  manual Purchasing. Setiap request menyimpan **lokasi tujuan** (gudang pusat atau gudang cabang
  peminta). Part dan vendor dari master; part/vendor baru boleh ditambah langsung (masuk master).
  Pilih vendor → **generate link** per request → vendor **hanya melampirkan PDF quotation** (tidak
  mengisi harga). *Status*: **Waiting for Request → On Process → Negotiation → Done**. Sistem membaca
  PDF menjadi harga/lead time/termin (Purchasing meninjau & mengoreksi) → tabel perbandingan +
  riwayat harga + ringkasan & saran. Tombol **Minta Negosiasi** → link baru → perbandingan ulang.
  Pilih satu penawaran → **Create PO**.
- **PO**: nomor otomatis; layout seperti quotation, judul Purchase Order; harga dari
  penawaran terpilih, bisa diedit; delivery time, lokasi kirim, termin, PIC gudang;
  PPN & diskon opsional. Saat create: sistem bandingkan harga vs master → tampilkan
  selisih (peringatan di atas batas Settings, default 5%) → pilih **pakai harga baru / rata-rata /
  Request Price Revision** (email). PO otomatis dipisah per vendor.
  *Status*: **Created → Waiting for Approval → Approved → Sent to Vendor → (Partial
  Received → All Received) → Closed**. Footer nama Purchasing + Manager.
- **Goods Receipt**: **Warehouse gudang tujuan** mencatat terima per nomor PO; kurang/reject
  tercatat. *Partial* → Purchasing **Request Action** ke vendor + due date (email). Vendor kirim
  ulang dengan PO sama → All Received. **Close Order** → AP tercatat di Accounting. Retur barang
  reject ke vendor dicatat Warehouse (stok reject berkurang).

### 4.10 Accounting
**Layar**: AR (Invoice customer) · AP (Bon hutang supplier) · Timeline jatuh tempo ·
Reimbursement · Laporan Besar · `(+)` Pembayaran (riwayat per invoice).
- **AR dikerjakan Accounting cabang** untuk cabangnya; **Accounting pusat (Jakarta) melihat dan
  mengendalikan AR semua cabang**; **AP selalu milik pusat** (walau barang diterima di gudang
  cabang).
- Invoice dari SO: item & harga **harus sama** dengan SO (terkunci; edit hanya tanggal,
  catatan, termin dari SO). Draft otomatis muncul saat SJ *Diterima* (AR) atau PO
  *Closed* (AP). Edit/delete selama belum Sent.
- `(+)` **Invoice DP** jalur Engineering (uang muka, dibuat setelah SO dikonfirmasi, dipotong di
  pelunasan). `(+)` **Nota kredit** otomatis dari Sales Return atas barang yang sudah di-invoice.
- *Status*: **Draft → Sent → Partially Paid → Paid (Closed) / Overdue / Void**.
  Pembayaran bisa cicil (catat tanggal, nominal, metode).
- Reminder otomatis (interval dari Settings) + **tombol reminder manual** → `mailto:`
  dengan PDF tagihan. Filter & sort per customer/vendor/status/jatuh tempo.
- Timeline: pembayaran terdekat & per bulan (AR vs AP).
- **Reimbursement**: semua peran ajukan (tanggal, kategori, nominal, bukti foto, catatan)
  → approval atasan (manager modul; peran tanpa manager → Superadmin) → Accounting bayar. Kategori &
  **batas nominal per kategori** (Settings). *Status*: **Submitted → Approved → Paid / Rejected**.
- **Laporan Besar** (filter bulan/tahun/cabang): uang masuk (AR dibayar), uang keluar
  (AP dibayar + reimbursement), penjualan, HPP, laba kotor, laba, serta **laba per dokumen/item**
  (harga jual − HPP aktual / harga jual − harga Inventory). Grafik tren + tabel; ekspor PDF/CSV.
  Bukan jurnal akuntansi penuh.

### 4.11 Dashboard
Per peran menampilkan kartu yang relevan (kartu "perlu tindakan" di atas); semua kartu/grafik bisa
diklik ke daftar terfilter. Rentang: bulan / 6 bulan / 1 tahun; filter cabang untuk yang berwenang.
Dashboard peran = halaman pertama setelah login (launchpad tetap di menu).
- Sales: quotation by status (line + bar), **target vs SO** (line), funnel Q→SO→Invoice,
  top customer, pengiriman tertunda.
- Purchase: PO by status, pengeluaran per vendor, PO terlambat, request menunggu.
- Engineering: estimasi menunggu approval, waktu rata-rata estimasi.
- PPIC/Production: WO by status, actual vs target harian (line), beban mesin, kendala.
- Warehouse/Inventory: nilai stok per cabang (line tren), item di bawah min, transfer
  berjalan, opname terakhir, tugas gudang hari ini.
- Accounting: AR/AP aging, cash in/out bulanan (line), jatuh tempo minggu ini, reimbursement
  menunggu pembayaran.
- Superadmin: ringkasan semua di atas + penjualan & laba per cabang.
Dominan grafik **line/garis** sesuai permintaan; bar hanya untuk perbandingan kategori.

### 4.12 Lintas modul `(+)`
- **Pusat notifikasi** (lonceng): approval menunggu, stok minimum, jatuh tempo, transfer,
  kendala produksi. Klik → ke dokumen.
- **Audit trail** di tiap dokumen (`ActivityTrail`): siapa, kapan, apa.
- **Pencarian global** (command menu) nomor dokumen / part / customer.
- **Approval inbox** per manager.

## 5. Alur lintas modul

```
JALUR CUSTOMER
Quotation(Customer) → Negotiation → Closed+PO → SO → cek stok cabang (tersedia − tercadang)
  → Warehouse picking → Surat Jalan → Diterima → AR → Paid
  ↘ Return (salah part / reject → nota kredit bila sudah di-invoice)

JALUR ENGINEERING
Price Request → Engineering HPP → Eng.Mgr approve → Estimated
  → Quotation(Engineering) → Negotiation → Closed+PO → SO
  → PPIC Order Request → stok? ──tidak──→ Purchase Request → tautan vendor (PDF)
  │                                       → PO → Pur.Mgr approve → Goods Receipt (gudang tujuan) → AP
  └─ya→ BOM (Library) → Routing → MRP (reservasi) → Jadwal & beban mesin → Work Order (+Bon Pengambilan)
  → Production progress → Bon Simpan (PPIC setujui) → FG per project (biaya aktual) → PPIC lapor Sales
  → Surat Jalan → Diterima → AR → Paid
```

## 6. Aturan umum
- Semua nomor dokumen dari Settings; tidak bisa diedit manual.
- Uang & qty = string desimal; tampil dengan `<Money>` / `<Qty>`.
- Validasi & aturan bisnis ditegakkan di "server" (mock handler), UI hanya menyembunyikan
  tombol.
- Dokumen yang sudah berstatus final tidak bisa dihapus, hanya *Void/Cancel* dengan alasan.
- Setiap dokumen punya tombol Cetak/PDF dengan kop perusahaan.

## 7. Urutan rilis (satu nomor = satu branch `dev/NNN-…`)

| No | Modul | Alasan urutan |
|---|---|---|
| 002 | Master Data + Settings | fondasi semua layar |
| 003 | Inventory + Warehouse | stok dipakai Sales, PPIC, Purchase |
| 004 | Sales: Quotation | alur demo paling sering ditunjukkan |
| 005 | Sales: SO, Deliveries, Return | |
| 006 | Engineering | sumber jalur kedua |
| 007 | PPIC | |
| 008 | Production | |
| 009 | Purchase | butuh PPIC request & warehouse receipt |
| 010 | Accounting | butuh SJ & PO |
| 011 | Dashboard + Notifikasi + Audit | butuh data semua modul |

Modul `features/manufacturing` bawaan template **diganti** oleh PPIC + Production baru;
komponennya (`BomTree`, `RoutingFlow`, `KanbanBoard`, `Scheduler`, `StateTimeline`,
`WorkInstructionRunner`, dll.) dipakai ulang. `features/customers` dilebur ke Master Data.

**Revisi kode 002–006** (sudah dibangun; perlu disesuaikan dengan keputusan 007–011). Dikerjakan
bertahap bersama fitur 007–011, masing-masing di branch `dev/<nomor>-…` sendiri, mengikuti aturan
fase 2 (`spec → plan → todo → kode`). Ringkas perubahan per fitur:

| No | Fitur | Perubahan kode yang diperlukan | Dikerjakan bersama |
|---|---|---|---|
| 002 | Master Data | Jabatan operator + tarif (dasar & khusus per workstation); riwayat harga beli di detail part; stok tercadang per project di detail part; peran baru Accounting pusat & izin AR semua cabang | 007, 008, 009, 010 |
| 002 | Settings | Penomoran baru (Goods Receipt, AP, Invoice DP, Nota kredit, Reimbursement, Laporan harian); setting Purchase (selisih harga, masa tautan); kategori & batas reimbursement + rekening per cabang; komponen overhead pabrik (diisi PPIC) | 008, 009, 010 |
| 003 | Inventory | Harga Inventory boleh berubah dari pembelian di cabang mana pun; reservasi stok per project (tersedia = qty − tercadang); FG per project dengan biaya aktual; riwayat harga beli | 007, 008, 009 |
| 003 | Warehouse | Penerimaan PO di gudang cabang peminta; layar tugas gudang; bon pengambilan disetujui Warehouse; bon simpan FG per project | 007, 008, 009 |
| 004 | Sales: Quotation | Ready/Indent pakai stok tersedia; approval diskon masuk kotak approval & notifikasi | 007, 011 |
| 005 | Sales: SO/Deliveries/Return | Status SO `Siap dikirim`/`Invoiced`/`Closed`; SJ Engineering mengeluarkan stok FG project; batal SO melepas reservasi; retur setelah invoice → nota kredit; Invoice DP; Customer 360 + invoice & sisa piutang | 007, 008, 010 |
| 006 | Engineering | Labor pilih jabatan (tarif master); Library Produk sebagai titik awal BOM PPIC; HPP estimasi vs biaya aktual | 007, 008, 010 |

Statusnya dicatat di tabel [README](README.md) dan dikerjakan setelah spec/mock untuk 007 siap.

## 8. Di luar cakupan rilis pertama
Cutplan/nesting, OEE, CRP penuh, jurnal akuntansi & neraca, payroll/HR, multi-mata uang,
e-faktur, integrasi email/WhatsApp nyata, pembacaan PDF sungguhan (prototipe: simulasi), aplikasi mobile.

## 9. Keputusan
- 2026-10-09: PRD induk disinkronkan (v0.3) dengan keputusan rinci PRD 007–011. Perubahan berlaku
  pada §3 (peran PPIC/Production/Accounting), §4.1 (jabatan operator, riwayat harga, reservasi),
  §4.2 (penomoran & setting baru), §4.3 (harga Inventory dari mana pun, reservasi, FG per project),
  §4.4 (penerimaan PO di gudang peminta, layar tugas), §4.5 (picking FG project, nota kredit),
  §4.6 (labor per jabatan, HPP vs aktual, Library & ECN di luar cakupan), §4.7 (Library Produk,
  jadwal manual, reservasi), §4.8 (progres & biaya aktual, andon), §4.9 (vendor hanya PDF, riwayat
  harga), §4.10 (AR per cabang + pusat, AP pusat, DP, nota kredit). Revisi kode 002–006 dijadwalkan
  mengikuti (§7). Rujukan rinci: PRD tiap modul di `docs/PRD/`.
- 2026-10-09: Barang pembelian diterima di gudang peminta (PPIC → pusat, cabang → gudang cabang);
  proses pembelian tetap di pusat. Aturan stok 003 "barang dari supplier hanya boleh masuk di
  Jakarta" **dihapus**.
- 2026-10-09: Vendor pada request penawaran **hanya melampirkan PDF quotation** (tidak mengisi harga);
  sistem membaca PDF dan Purchasing meninjau (prototipe: simulasi).
- 2026-10-05: Sales, Sales Manager, Warehouse, dan Accounting per cabang (dokumen & approval
  terbatas pada cabangnya). Purchasing tetap hanya di pusat. Menggantikan keputusan "Accounting
  hanya di pusat"; **Accounting pusat tetap mengendalikan AR semua cabang & seluruh AP**.
- 2026-10-05: satu harga stok untuk semua cabang (harga Inventory perusahaan), tanpa rata-rata
  per cabang. Purchasing & Accounting pusat mengendalikan pembelian; semua pembelian lewat pusat.
- 2026-10-05: rantai approval diskon berhenti di Sales Manager. Superadmin bukan tahap
  approval, melainkan pengendali penuh sistem (override apa pun, tercatat di audit).
- 2026-10-05: semua default v0.1 disetujui; 3 cabang (Jakarta, Surabaya, Medan); produksi
  hanya di Jakarta; HR/payroll, jurnal/neraca, multi-mata uang, e-faktur tetap di luar cakupan.
