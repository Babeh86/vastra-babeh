# Spec — 004 Sales: Quotation

Status: **Draft**

Branch: `dev/004-sales-quotation` · Rujukan: [PRD §4.5](../../../PRD.md)

## Tujuan
Sales, Sales Manager, dan Superadmin bisa membuat, mengirim, merevisi, dan menutup penawaran
untuk dua jalur (Customer dan Engineering) dengan perhitungan otomatis, batas diskon per peran,
dan dokumen PDF berkop perusahaan.

## Alur & status

```
Jalur Customer:     Draft ──Simpan──> Created ──Kirim──> Negotiation ──Close + PO──> Won
                      │                  │                   │  ↺ revisi (R1, R2…)
                      └─Hapus            └───────────────────┴──Lost (alasan)

Jalur Engineering:  Price Request: Estimation On Process ──(Engineering, 006)──> Estimated
                    Estimated ──Proceed to Quotation──> Draft → (alur sama seperti di atas)
```

- **Draft**: tersimpan, belum final; boleh dihapus. Nomor sudah terbit saat pertama disimpan.
- **Created**: final, siap dikirim.
- **Waiting Approval** (`(+)` dari PRD): diskon melebihi batas Sales → harus disetujui Sales
  Manager sebelum bisa Created/dikirim. Sales Manager tidak boleh melebihi batasnya sendiri
  (422). Superadmin tanpa batas.
- **Kirim ke customer**: membuka pratinjau PDF + `mailto:` ke email customer (subjek & isi terisi);
  status → **Negotiation**.
- **Edit** saat Created/Negotiation → **revisi baru** (nomor + `-R1`, `-R2`…), isi revisi lama
  disimpan untuk dibandingkan. Simpan sebagai Draft, atau **Simpan & kirim** → Negotiation.
- **Close (Won)**: wajib lampirkan PO customer (nomor PO, tanggal, file). Nanti 005 membuat SO
  otomatis dari quotation Won; di 004 quotation Won tampil sebagai "Menunggu SO".
- **Lost**: wajib alasan (harga, waktu, kalah kompetitor, batal proyek, lainnya + catatan).
- **Kedaluwarsa**: Created/Negotiation yang lewat masa berlaku ditandai (badge), tetap bisa
  direvisi.

## Isi dokumen

**Kepala** (dari Settings + pilihan): kop perusahaan, nomor, tanggal, customer (nama, alamat,
kontak, email), cabang penjual, nama sales.

**Jalur Customer — baris**
| Jenis | Sumber | Harga | Keterangan |
|---|---|---|---|
| Part | Master Part | harga jual master (terkunci) | **Ready JKT / Ready SBY / Indent** dihitung dari stok tiap cabang terhadap qty baris |
| Jasa | Master Jasa | harga master (terkunci) | ditampilkan di bawah kelompok part |
| Custom | diketik bebas (nama, satuan, qty, harga) | bebas | tanpa hubungan ke inventory |

Qty ± per baris, hapus/urutkan baris.

**Jalur Engineering — baris**: item hasil estimasi (nama item, qty, harga/pc dari Engineering,
total). Qty boleh diubah; harga/pc dari estimasi.

**Hitungan (otomatis, dihitung ulang server)**
```
Subtotal part + Subtotal jasa + Subtotal custom = Subtotal
Diskon (opsional, %)                            = Subtotal × diskon%
DPP                                             = Subtotal − Diskon
PPN 11% (opsional)                              = DPP × 11%
Total                                           = DPP + PPN
```

**Term & condition**
- Customer: lama indent, termin pembayaran, masa berlaku penawaran, lama pengerjaan.
- Engineering: minimum order, delivery time, termin pembayaran, masa berlaku.
- Nilai awal dari Settings/customer (termin), bisa diubah.

**Kaki**: "Terima kasih atas kepercayaan Anda…", nama sales (dan jabatan).

## Cakupan — layar

Menu baru **"Penjualan"** (setelah Ruang kerja):

### A. Daftar quotation — `/sales/quotations` (P-02)
- Tab status: Semua · Draft · Menunggu approval · Created · Negotiation · Won · Lost.
- Kolom: nomor (+revisi), customer, jalur, total, status (+badge kedaluwarsa), sales, tanggal,
  berlaku s/d. Klik baris → dokumen.
- Filter: jalur, sales (Manager/Superadmin), rentang tanggal; cari nomor/customer.
- Kartu KPI (klik → filter): nilai dalam negosiasi, win rate 90 hari, menunggu approval,
  kedaluwarsa.
- Tombol **Quotation baru** → pop-up pilih **Customer** atau **Engineering**.
- `(+)` **Duplikat** dari menu baris (membuat Draft baru dengan isi sama).

### B. Editor / dokumen quotation — `/sales/quotations/new?kind=customer`, `/sales/quotations/:id` (P-04)
- Mode edit (Draft, atau revisi) memakai `LineItemsGrid` edit + `TotalsPanel`; mode baca untuk
  status lain dengan tombol aksi sesuai status: Simpan draft · Simpan · Ajukan approval ·
  Setujui/Tolak (Manager) · Kirim ke customer · Revisi · Close (Won) · Lost · Hapus · Cetak/PDF · Duplikat.
- Panel samping: status (`WorkflowStepper`), riwayat (`ActivityTrail`: dibuat, dikirim, revisi,
  approval, close/lost), daftar revisi + bandingkan (`RevisionCompare`).
- Pemilih part menampilkan stok per cabang dan harga jual; peringatan bila harga jual kosong.

### C. Permintaan estimasi (jalur Engineering) — `/sales/price-requests` (P-02 + form modal)
- Form: customer, judul/nama item, qty, jenis material (master), file (jpg/dwg/dxf/xlsx/pdf, maks
  5 berkas — disimpan nama & ukuran, gambar diberi pratinjau), catatan → **Create** →
  status **Estimation On Process**.
- Daftar status: Estimation On Process · Estimated · Quoted. Estimated menampilkan hasil harga
  dari Engineering; tombol **Proceed to Quotation** membuat quotation jalur Engineering (Draft).
- Sisi Engineering (mengerjakan estimasi HPP) dibangun di 006; untuk demo, seed berisi beberapa
  permintaan yang sudah **Estimated**.

### D. Cetak / kirim
- Layout PDF: kop perusahaan, judul **PENAWARAN HARGA / QUOTATION**, nomor & tanggal, kepada,
  tabel baris (kelompok Part · Jasa · Lainnya, kolom keterangan Ready/Indent), ringkasan hitungan,
  T&C, kaki dengan nama sales. Memakai `PrintPreview` yang sudah ada.
- **Kirim ke customer**: buka pratinjau (tombol Simpan PDF) lalu `mailto:` berisi email customer,
  subjek "Penawaran {nomor} — {perusahaan}", isi ringkas + total; status → Negotiation.

## Aturan server (mock)
- Customer wajib aktif; minimal satu baris; qty > 0; harga part/jasa diambil server dari master
  (harga dari client diabaikan untuk part/jasa).
- Diskon 0–100; > batas Sales → status Waiting Approval (kecuali Sales Manager ≤ batasnya,
  atau Superadmin); Sales Manager > batasnya → 422.
- Hanya Draft yang bisa dihapus; Won/Lost final (Superadmin boleh membuka ulang ke Negotiation `(+)`).
- Sales hanya melihat & mengubah quotation miliknya; Sales Manager & Superadmin melihat semua.
- Semua angka uang dihitung ulang di server (Decimal, dibulatkan ke rupiah).

## Endpoint
```
GET    /sales/quotations?q=&status=&kind=&salesId=&from=&to=&expired=1&page=&pageSize=&sort=
GET    /sales/quotations/{id}                       → Quotation (+ revisions[], activity[])
POST   /sales/quotations          QuotationBody      → 201 (Draft)
PUT    /sales/quotations/{id}     QuotationBody      → Quotation (Draft) | revisi baru bila Created/Negotiation
DELETE /sales/quotations/{id}                        → 204 | 409 (bukan Draft)
POST   /sales/quotations/{id}/finalize               → Created | Waiting Approval
POST   /sales/quotations/{id}/approve | reject {note}  (sales.quotation.approve)
POST   /sales/quotations/{id}/send                   → Negotiation (+ mailto data)
POST   /sales/quotations/{id}/win  { poNumber, poDate, poFile }   → Won
POST   /sales/quotations/{id}/lose { reason, note }  → Lost
POST   /sales/quotations/{id}/duplicate              → 201 Draft
GET    /sales/quotations/summary                     → kartu KPI
GET    /sales/price-requests?status=  GET /sales/price-requests/{id}
POST   /sales/price-requests      PriceRequestBody   → 201 (estimation_on_process)
POST   /sales/price-requests/{id}/quote              → 201 Quotation (Engineering, Draft)
```

## Seed demo
- ±30 quotation 6 bulan terakhir dari 3 sales: campuran Draft, Created, Negotiation (beberapa
  revisi R1/R2, 2 kedaluwarsa), Won (dengan PO), Lost (alasan), 1 Waiting Approval (diskon 8%).
- 5 price request: 2 Estimation On Process, 2 Estimated (siap di-proceed), 1 Quoted.

## Di luar cakupan
- Pembuatan SO dari Won (005), pengerjaan estimasi HPP (006), dashboard grafik quotation (011),
  email sungguhan, tanda tangan digital, multi mata uang.

## Kriteria selesai
- [x] Quotation Customer: part (dengan Ready/Indent), jasa, custom; hitungan diskon & PPN benar
- [x] Diskon > 5% oleh Sales → Waiting Approval → disetujui Sales Manager; Manager > 15% ditolak
- [x] Kirim → pratinjau PDF + `mailto:` ke email customer, status Negotiation
- [x] Revisi dari Negotiation menghasilkan nomor -R1 dan revisi lama bisa dibandingkan
- [x] Close wajib PO; Lost wajib alasan; Draft bisa dihapus, lainnya tidak
- [x] Price request → (seed Estimated) → Proceed to Quotation membuat quotation Engineering
- [x] Sales hanya melihat quotation miliknya
- [x] Semua teks en + id; `pnpm check` lolos
