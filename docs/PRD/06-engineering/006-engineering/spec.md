# Spec — 006 Engineering

Status: **Draft**

Branch: `dev/006-engineering` · Rujukan: [PRD §4.6](../../../PRD.md)

## Tujuan
Engineering menghitung **HPP (biaya pokok) untuk keseluruhan job** pada setiap permintaan estimasi
dari Sales, lalu Engineering Manager menyetujuinya. **Engineering hanya menentukan HPP.** Harga jual,
qty, minimum order, delivery time, dan kelengkapan penawaran lain ditentukan **Sales** di quotation,
dengan HPP Engineering sebagai acuan biaya.

## Prinsip (keputusan 2026-10-05)
- Permintaan estimasi bisa berasal dari **Sales** (004) **atau dibuat Engineering sendiri** —
  keduanya masuk ke antrean yang sama.
- Output Engineering = **HPP total** (material + labor + consumable + indirect). Tanpa margin,
  tanpa harga jual, tanpa lead time.
- Harga item engineering di quotation **bukan dari master inventory** dan **bukan dari Engineering** —
  Sales yang mengisinya, melihat HPP sebagai acuan untuk menentukan margin.
- **Qty job dikunci dari permintaan** saat HPP dihitung; bila berubah banyak, Sales minta Engineering hitung ulang.
- **Analisa gambar**: file CAD/gambar bisa dianalisa menjadi **saran material**. Di prototipe ini
  simulasi (mock mengembalikan part usulan dari master, deterministik per nama file) — parser CAD
  sungguhan menggantikan isi endpoint saat backend ada. Hasil = saran; Engineering tetap meninjau &
  mengedit sebelum masuk perhitungan.

## Alur & status
Menyatukan workflow PRD dengan status price request yang dipakai Sales (004/005):

```
Price Request (requested) ──Engineering buka & hitung HPP──> On Process
  On Process ──Submit──> Waiting Approval ──Eng. Manager──┬─ Approve → Estimated
                                                          └─ Reject (alasan) → On Process
  Estimated ──Sales: Proceed to Quotation (004), set harga jual──> Quoted  (SO → "Di PPIC")
```

`PriceRequestStatus`: `requested · on_process · waiting_approval · estimated · quoted`
(menggantikan `estimation_on_process`; seed 004 dimigrasikan).

## Perhitungan HPP (fungsi bersama `computeEstimate`, pola `computeQuotation`)
Untuk **keseluruhan qty job**; dipakai editor (pratinjau) dan server (angka resmi).

```
Direct:
  Material   = Σ (part dari inventory: qty × harga Inventory)     ← peringatan bila qty > stok
  Labor      = Σ (deskripsi: orang × jam × tarif/jam)
  Consumable = Σ (deskripsi: nominal)
  Total 1    = Material + Labor + Consumable
Indirect (% dari Total 1, default dari Settings, bisa diubah per baris):
  Overhead, Admin, Depresiasi, Safety factor, Maintenance
  Total 2    = Σ (Total 1 × %)
HPP          = Total 1 + Total 2        ← satu-satunya keluaran Engineering
```
`hppPerUnit = HPP ÷ qty job` disimpan juga sebagai acuan untuk Sales (bukan harga jual).
Semua dibulatkan ke rupiah (fungsi Decimal yang sudah ada). Material memakai harga Inventory;
estimasi tidak menggerakkan stok (qty > stok hanya peringatan).

## Cakupan — layar (menu baru "Engineering")

### A. Daftar estimasi — `/engineering/estimates` (P-02)
- Tab status: Semua · Price Request · On Process · Menunggu Approval · Estimated · Quoted.
- Kolom: nomor (PRQ), judul/item, customer, qty, HPP (bila ada), HPP/unit, status, dibuat.
- KPI (klik → filter): belum dikerjakan (requested), sedang dihitung, menunggu approval, rata-rata
  waktu estimasi 90 hari.
- Tombol **Permintaan baru** (Engineering membuat sendiri: customer, judul, qty, material, file, catatan — endpoint `POST /sales/price-requests` yang sama).
- Engineering & Engineering Manager melihat semua (satu tim pusat).

### B. Detail & editor estimasi — `/engineering/estimates/:id` (P-04)
- Kepala: nomor, customer, judul, qty, material diminta, file dari Sales (pratinjau gambar),
  catatan Sales, nama peminta.
- **Editor HPP** (status requested/on_process, atau setelah reject): `LineItemsGrid` edit untuk
  Material (SearchableSelect part + qty; harga & stok otomatis, tanda merah bila kurang), Labor
  (orang, jam, tarif), Consumable (nama, nominal); input Indirect % (prefill Settings);
  **upload gambar teknik** (jpg/png/dwg/dxf/pdf) + tombol **Analisa gambar** per file → saran material
  (dialog tinjau: centang part + qty → tambahkan ke baris Material). `TotalsPanel`: Total 1, rincian indirect, Total 2,
  **HPP**, **HPP/unit**. Aksi: Simpan (draft on_process) · Submit (→ Waiting Approval).
  Tidak ada margin / harga jual / lead time di sini.
- **Mode baca** (waiting_approval/estimated/quoted): rincian HPP read-only.
- Approval (Eng. Manager, status waiting_approval): **Setujui** → Estimated · **Tolak** (alasan)
  → On Process.
- Panel samping: status (`WorkflowStepper`), riwayat (`ActivityTrail`), link quotation bila quoted.
- Estimated → info "siap di-Proceed oleh Sales; Sales menentukan harga jual".

## Perubahan pada modul lain
- `mocks/sales/core.ts`: `PriceRequestStatus` baru; `estimate` jadi objek rincian HPP
  `{ material[], labor[], consumable[], indirect{...}, total1, total2, hpp, hppPerUnit, drawings[], by, at }`.
  **Hapus `unitPrice`/`leadTimeDays` dari estimate.**
- **Proceed to Quotation (004)** diubah: quotation Engineering dibuat dengan item line **harga 0**
  (Sales isi), `deliveryTime`/`minOrder` kosong (Sales isi). `estimate.hpp`/`hppPerUnit` dibawa agar
  editor quotation menampilkannya sebagai acuan.
- **Editor quotation (004)**: baris `item` (engineering) kini **harga bisa diubah Sales** (seperti
  custom), dengan catatan "HPP/unit: Rp…" di bawah baris; `normalizeLines` menerima harga item dari
  client (tidak lagi dipaksa dari estimate).
- Seed 004/005 dimigrasikan ke estimate rincian HPP; quotation Engineering seed memakai harga jual
  (HPP + margin contoh) yang kini tersimpan di quotation, bukan di estimate.

## Aturan server (mock)
- Hitung ulang HPP di server dengan `computeEstimate`; `total1/total2/hpp/hppPerUnit` dari server.
- Submit hanya bila ada ≥1 baris (material/labor/consumable) (422).
- Approve/reject hanya `engineering.estimate.approve`, hanya saat `waiting_approval`; reject wajib alasan.
- Edit hanya saat `requested`/`on_process`; estimated/quoted terkunci (buka via reject sebelum quoted).

## Endpoint
```
GET  /engineering/estimates?q=&status=&page=…      GET /engineering/estimates/summary
GET  /engineering/estimates/{id}
PUT  /engineering/estimates/{id}   EstimateBody     → simpan (on_process) | 422
POST /engineering/estimates/{id}/submit             → waiting_approval | 422
POST /engineering/estimates/{id}/approve            → estimated  (engineering.estimate.approve)
POST /engineering/estimates/{id}/reject  { note }   → on_process
POST /engineering/estimates/{id}/analyze { fileName } → { suggestions:[{partId, qty, reason}] }  (simulasi; parser CAD nyata menyusul)
```
(Price request & Proceed to Quotation tetap di `mocks/sales`; Engineering lapisan di atasnya.)

## Seed demo
Dari price request seed 004/005: 1 `requested`, 1 `on_process` (HPP tersimpan sebagian),
1 `waiting_approval`, 2 `estimated` (HPP lengkap, siap Proceed), 1 `quoted` (sudah jadi quotation/SO,
harga jual di quotation). Nilai HPP wajar untuk pekerjaan conveyor.

## Di luar cakupan
- Library estimasi, ECN/revisi BOM, DrawingViewer multi-revisi, perhitungan kapasitas, BOQ sebagai
  dokumen PPIC (disiapkan sebagai data untuk 007), upload file sungguhan (hanya nama + pratinjau).

## Kriteria selesai
- [x] Engineering menghitung HPP (material + stok warning, labor, consumable, indirect %) → HPP & HPP/unit
- [x] Angka editor = angka server (computeEstimate dipakai keduanya)
- [x] Submit → Waiting Approval; Manager approve → Estimated, reject (alasan) → On Process
- [x] Engineering tak bisa approve estimasinya sendiri
- [x] Proceed to Quotation: item engineering harga **diisi Sales** (bukan master, bukan Engineering),
      HPP/unit tampil sebagai acuan
- [x] Permintaan bisa dari Sales maupun dibuat Engineering sendiri
- [x] Analisa gambar mengembalikan saran material; ditinjau lalu ditambahkan ke perhitungan
- [x] Semua teks en + id; `pnpm check` lolos
