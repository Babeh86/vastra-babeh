# PRD — Ozwals ERP

Status: **v0.2 — disetujui** (5 Okt 2026). Tanda `(+)` = tambahan dari saya yang tidak ada
di permintaan asli; coret bila tidak perlu.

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
| PPIC | Order Request, BOM, Routing, MRP, Schedule, WO, Inventory Control, Project | bon simpan FG, re-planning |
| Production | Progress, kendala, hasil harian, bon simpan | — |
| Warehouse (per cabang) | Stock in/out, FG, transfer, opname, goods receipt, picking SJ | bon pengambilan |
| Accounting (per cabang) | AR/AP, invoice, reimbursement, laporan cabangnya | reimbursement |

Setiap user terikat ke **satu cabang** (Superadmin: semua). **Sales, Sales Manager, Warehouse, dan
Accounting ada di setiap cabang** dan hanya bekerja dengan dokumen cabangnya. **Purchasing hanya ada
di kantor pusat (Jakarta)**: semua proses pembelian lewat pusat; barang dikirim vendor ke gudang yang
meminta (pusat untuk kebutuhan PPIC, gudang cabang untuk kebutuhan cabang). Cabang juga tetap bisa
diisi lewat transfer. PPIC, Production, dan Finish
Good Warehouse hanya ada di Jakarta; Surabaya & Medan hanya stok jual + transfer. Reimbursement bisa diajukan
semua peran.

## 4. Modul

Notasi: **Layar** · *Status* · Aturan.

### 4.1 Master Data
**Layar**: Part · Jasa · Customer · Supplier/Vendor · Mesin & Workstation · User ·
Role & Permission · Cabang/Gudang/Lokasi · `(+)` Satuan (UoM) · `(+)` Kategori part ·
`(+)` Jenis material.
- Part: kode, nama, kategori, UoM, material, harga beli terakhir, harga rata-rata, harga
  jual, min qty per cabang, lead time, supplier utama, gambar.
- Jasa: kode, nama, satuan, harga.
- Customer/Supplier: nama, NPWP, alamat, kontak, email (dipakai `mailto:`), termin.
- Mesin/Workstation: kode, nama, cabang, jam kerja/hari, OEE/efisiensi, tarif/jam.
- Semua master: CRUD + impor/ekspor CSV (`ImportWizard`, `ExportDialog`).

### 4.2 Settings
- Profil perusahaan (kop surat: logo, nama, alamat, kontak, NPWP, bank).
- **Penomoran** untuk: Quotation, SO, PO, Surat Jalan, Work Order, Batch/WS, Inventory,
  Bon Pengambilan, Bon Masuk, Invoice, `(+)` Purchase Request, `(+)` Stock Transfer,
  `(+)` Return, `(+)` Opname. Pola bebas dengan token `{PREFIX}{YYYY}{MM}{SEQ:4}`,
  reset urutan per bulan/tahun/tidak. Pratinjau nomor berikutnya.
- Diskon maks: Sales, Sales Manager. Sales melebihi batas → approval Sales Manager
  (puncak rantai approval). Sales Manager tidak boleh melebihi batasnya sendiri.
- Target penjualan per bulan (per sales dan total).
- PPIC: jam kerja/shift, hari kerja/bulan, default scrap %, metode gross (kali/yield),
  safety stock default, allowance %.
- Accounting: interval reminder jatuh tempo (H-7, H-3, H-0, H+…), default termin, rekening bank per
  cabang, kategori reimbursement + **batas nominal per kategori**.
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
- **Satu harga untuk semua cabang** = harga Inventory perusahaan (rata-rata bergerak, hanya
  berubah saat barang masuk dari supplier di pusat). Harga ini patokan untuk barang yang dijual /
  di-invoice. Qty tetap per cabang. Stok reject dipisah tanpa nilai.

### 4.4 Warehouse
**Layar**: Stock In/Out · Stock Warehouse (barang beli) · Finish Good Warehouse (hasil
produksi, WIP/FG) · Warehouse Cabang & Stock Transfer · Stock Opname · Tugas (picking SJ,
goods receipt, bon pengambilan, bon simpan).
- Setiap pergerakan punya jenis: `PO_IN`, `SALES_OUT`, `PROD_ISSUE` (bon pengambilan),
  `PROD_RECEIPT` (bon simpan), `TRANSFER_OUT/IN`, `RETURN_IN`, `ADJUST` (opname),
  `(+)` `SCRAP`. Semua mencatat ref dokumen, oleh siapa, ke mana.
- Keluar ke customer / masuk dari vendor otomatis membuat **draft AR / AP** di Accounting.
- FG: tiap item punya status *WIP / Selesai* dan histori proses (WO, workstation).
- Transfer: *Requested → Approved → In Transit → Received*; bisa dibatalkan dengan alasan
  selama belum Received, stok kedua sisi kembali. Request transfer dari layar stok cabang
  lain (klik part → Request). Notifikasi ke cabang tujuan.
- Opname: pilih cabang + lokasi/kategori → sistem bekukan snapshot → input hitung fisik
  (manual / scan) → selisih otomatis → approval Warehouse admin → posting `ADJUST` →
  cetak PDF. Status *Draft → Counting → Review → Posted*.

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

**Sales Return**
- Pilih nomor SJ → centang part + qty → alasan **Salah Part** (kembali ke stok + nilai)
  atau **Reject** (ke stok reject, tanpa nilai). Kekurangan dibuat SO baru manual
  (tombol pintas "Buat SO pengganti" `(+)`).

### 4.6 Engineering
**Layar**: Price Request (kanban/tab per status) · Detail estimasi · `(+)` Library
estimasi (template perhitungan yang bisa dipakai ulang) · `(+)` Drawing/revisi gambar
(`DrawingViewer`) · `(+)` ECN sederhana (perubahan BOM → versi baru).
- *Status*: **Price Request → On Process → Waiting for Approval → Estimated → Done**
  (Done = sudah jadi SO & diteruskan ke PPIC). Permintaan bisa dari Sales **atau** dibuat
  Engineering sendiri. Status akhir yang dipakai: Price Request → On Process → Waiting Approval →
  Estimated → Quoted.
- **Estimated Part** (pop-up/halaman): per part ada file gambar.
  - Direct: Material (pilih dari inventory, tampil harga & stok, **peringatan stok kurang**),
    Labor (jumlah orang × jam × tarif), Consumable → **Total 1**.
  - Indirect (% dari Total 1, default dari Settings, bisa diubah): Overhead, Admin,
    Depresiasi, Safety, Maintenance → **Total 2**.
  - **HPP = Total 1 + Total 2** (untuk keseluruhan qty job). **Engineering hanya menentukan HPP**:
    harga jual, qty, min order, delivery time ditentukan **Sales** di quotation (HPP/unit hanya
    acuan). Baris bisa ditambah/kurang, semua otomatis.
  - **Analisa gambar**: file gambar/CAD dianalisa menjadi saran material (di prototipe: simulasi);
    Engineering meninjau dan menyesuaikan sebelum HPP final.
  - Submit → Waiting for Approval → Eng. Manager approve/reject (alasan).
- Output ke PPIC: **BOQ** (daftar material + qty) + gambar.

### 4.7 PPIC
**Layar**: Order Request · BOM · Routing · MRP · Schedule Produksi · Work Order ·
Inventory Control · Alur per Project.
- **Order Request**: SO jalur Engineering (sudah ada BOQ) + order langsung Engineering.
  Cek stok → *Ready* → BOM; *Not Ready* → **Purchase Request** otomatis ke Purchasing.
- **BOM** multi-level (`BomTree`): kode, deskripsi, UoM, qty per, tipe make/buy/phantom,
  scrap %, lead time, supplier, revisi & tanggal berlaku. Gross = Net × (1+scrap) atau
  Net ÷ (1−scrap) sesuai Settings. Revisi lama nonaktif.
- **Routing** (`RoutingFlow`): op, proses, mesin/workstation, setup (menit/batch), run
  (menit/unit), operator. `(+)` Hitung otomatis: jam beban, hari kerja, bottleneck.
- **MRP**: per item `Net = Gross − On Hand − PO datang + Safety`; offset lead time →
  tanggal PO paling lambat; bulatkan MOQ. Tombol **Buat Purchase Request** untuk item
  net > 0.
- **Schedule Produksi**: workstation berjenjang (ikon klik & edit; tambah/kurang) dari
  Raw Material → … → Finish Good; parameter tiap tahap: waktu proses, travelling,
  stacking, batching (bisa ditambah). Time frame per project (hari/minggu/bulan) →
  Gantt (`Scheduler`). Target produksi per hari. Running hour per mesin dari master.
- **Work Order**: nomor otomatis, dari schedule; diteruskan ke Production. *Status*:
  **Created → Released → In Progress → Done → Closed**; edit/delete tercatat (audit).
  Bila perlu part inventory → **Bon Pengambilan** ke Warehouse; ACC → stok & nilai
  berkurang.
- **Inventory Control**: set min qty per part/cabang; stok mendekati habis → notifikasi
  (in-app + log email) → pintasan Purchase Request. Monitor FG: actual vs target/hari.
  FG siap kirim → **Lapor ke Sales** (SO jadi Ready to Deliver).
- **Alur per Project**: satu halaman per SO/project: posisi material tiap tahap,
  progress %, WO, kendala; interaktif, cetak PDF.
- Fase 2 (tidak di rilis pertama): cutplan/nesting, OEE, takt/line balancing, CRP penuh.
  Referensi perhitungan disimpan di [referensi-ppic.md](referensi-ppic.md).

### 4.8 Production
**Layar**: Work Order masuk · Production Progress (actual vs rencana PPIC per tahap/WS) ·
Kendala mesin (`StateTimeline`) · Hasil harian (actual vs target) · Bon Simpan FG.
- Terima WO + bon pengambilan → ambil ke Warehouse.
- Catat progress per workstation; kendala → laporan ke PPIC → PPIC re-plan.
- **Bon Simpan**: Production buat → PPIC setujui → Warehouse terima → masuk FG
  (status WIP/Selesai).
- `(+)` Terminal operator (layar besar, scan WO) dan andon memakai komponen template.

### 4.9 Purchase
**Layar**: Purchase Request · Purchase Order · Goods Receipt · `(+)` Vendor 360
(riwayat PO, harga, ketepatan kirim) · Halaman publik vendor.
- **Request**: dari PPIC (*Waiting for Request*) atau manual. Part dan vendor dari
  master; part/vendor baru boleh ditambah langsung (masuk master). Pilih vendor → **generate link** per
  request → vendor isi harga/lead time/termin + PDF. *Status*: **Waiting for Request →
  On Process → Negotiation → Done**. Tabel perbandingan otomatis; tombol **Minta
  Negosiasi** → link baru → perbandingan ulang. Pilih satu penawaran → **Create PO**.
- **PO**: nomor otomatis; layout seperti quotation, judul Purchase Order; harga dari
  penawaran terpilih, bisa diedit; delivery time, lokasi kirim, termin, PIC gudang;
  PPN & diskon opsional. Saat create: sistem bandingkan harga vs master → tampilkan
  selisih → pilih **pakai harga baru / rata-rata / Request Price Revision** (email).
  *Status*: **Created → Waiting for Approval → Approved → Sent to Vendor → (Partial
  Received → All Received) → Closed**. Footer nama Purchasing + Manager.
- **Goods Receipt**: Warehouse catat terima per nomor PO; kurang/reject tercatat.
  *Partial* → Purchasing **Request Action** ke vendor + due date (email). Vendor kirim
  ulang dengan PO sama → All Received. **Close Order** → AP tercatat di Accounting.

### 4.10 Accounting
**Layar**: AR (Invoice customer) · AP (Bon hutang supplier) · Timeline jatuh tempo ·
Reimbursement · Laporan Besar · `(+)` Pembayaran (riwayat per invoice).
- Invoice dari SO: item & harga **harus sama** dengan SO (terkunci; edit hanya tanggal,
  catatan, termin dari SO). Draft otomatis muncul saat SJ *Diterima* (AR) atau PO
  *Closed* (AP). Edit/delete selama belum Sent.
- *Status*: **Draft → Sent → Partially Paid → Paid (Closed) / Overdue / Void**.
  Pembayaran bisa cicil (catat tanggal, nominal, metode).
- Reminder otomatis (interval dari Settings) + **tombol reminder manual** → `mailto:`
  dengan PDF tagihan. Filter & sort per customer/vendor/status/jatuh tempo.
- Timeline: pembayaran terdekat & per bulan (AR vs AP).
- **Reimbursement**: semua peran ajukan (tanggal, kategori, nominal, bukti foto, catatan)
  → approval atasan (manager modul; peran tanpa manager → Superadmin) → Accounting bayar. *Status*: **Submitted → Approved → Paid /
  Rejected**.
- **Laporan Besar** (filter bulan/tahun/cabang): uang masuk (AR dibayar), uang keluar
  (AP + reimbursement), penjualan, HPP (nilai stok keluar + estimasi engineering), laba
  kotor, laba. Grafik tren + tabel; ekspor PDF/CSV. Bukan jurnal akuntansi penuh.

### 4.11 Dashboard
Per peran menampilkan kartu yang relevan; semua kartu/grafik bisa diklik ke daftar
terfilter. Rentang: bulan / 6 bulan / 1 tahun.
- Sales: quotation by status (line + bar), **target vs SO** (line), funnel Q→SO→Invoice,
  top customer, pengiriman tertunda.
- Purchase: PO by status, pengeluaran per vendor, PO terlambat.
- Engineering: estimasi menunggu approval, waktu rata-rata estimasi.
- PPIC/Production: WO by status, actual vs target harian (line), beban mesin, kendala.
- Warehouse/Inventory: nilai stok per cabang (line tren), item di bawah min, transfer
  berjalan, opname terakhir.
- Accounting: AR/AP aging, cash in/out bulanan (line), jatuh tempo minggu ini.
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
Quotation(Customer) → Negotiation → Closed+PO → SO → cek stok cabang
  → Warehouse picking → Surat Jalan → Diterima → AR → Paid
  ↘ Return (salah part / reject)

JALUR ENGINEERING
Price Request → Engineering HPP → Eng.Mgr approve → Estimated
  → Quotation(Engineering) → Negotiation → Closed+PO → SO
  → PPIC Order Request → stok? ──tidak──→ Purchase Request → link vendor
  │                                       → PO → Pur.Mgr approve → Goods Receipt → AP
  └─ya→ BOM → Routing → MRP → Schedule → Work Order (+Bon Pengambilan)
  → Production progress → Bon Simpan → FG Warehouse → PPIC lapor Sales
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

## 8. Di luar cakupan rilis pertama
Cutplan/nesting, OEE, CRP penuh, jurnal akuntansi & neraca, payroll/HR, multi-mata uang,
e-faktur, integrasi email/WhatsApp nyata, pembacaan PDF sungguhan (prototipe: simulasi), aplikasi mobile.

## 9. Keputusan
- 2026-10-09: Barang pembelian diterima di gudang peminta (PPIC → pusat, cabang → gudang cabang);
  proses pembelian tetap di pusat. Berdampak pada aturan stok 003 (barang dari supplier sebelumnya
  hanya boleh masuk di Jakarta) — disesuaikan saat fase spec.
- 2026-10-05: Sales, Sales Manager, Warehouse, dan Accounting per cabang (dokumen & approval
  terbatas pada cabangnya). Purchasing tetap hanya di pusat. Menggantikan keputusan "Accounting
  hanya di pusat".
- 2026-10-05: satu harga stok untuk semua cabang (harga Inventory perusahaan), tanpa rata-rata
  per cabang. Purchasing & Accounting hanya di pusat; semua pembelian lewat pusat.
- 2026-10-05: rantai approval diskon berhenti di Sales Manager. Superadmin bukan tahap
  approval, melainkan pengendali penuh sistem (override apa pun, tercatat di audit).
- 2026-10-05: semua default v0.1 disetujui; 3 cabang (Jakarta, Surabaya, Medan); produksi
  hanya di Jakarta; HR/payroll, jurnal/neraca, multi-mata uang, e-faktur tetap di luar cakupan.
