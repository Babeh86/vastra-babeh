# Todo — 006 Engineering

Status: **Draft**

## Inti & migrasi
- [x] `computeEstimate()` di `packages/utils` (direct, indirect %, HPP, HPP/unit)
- [x] `PriceRequestStatus` baru + tipe `estimate` rincian HPP di `mocks/sales/core.ts` (hapus unitPrice/leadTime)
- [x] Migrasi seed 004/005: estimate rincian + status requested/on_process/waiting_approval/estimated/quoted
- [x] Proceed-to-Quotation: item harga 0, deliveryTime/minOrder kosong, bawa hpp; `normalizeLines` terima harga item dari client

## Mock
- [x] `estimates.mock.ts`: list/summary/detail, PUT (hitung+simpan), submit, approve, reject, analyze
- [x] Analisa gambar: saran material deterministik dari master

## UI
- [x] Editor quotation (004): baris item harga editable Sales + catatan HPP/unit
- [x] `engineering.api.ts` + daftar estimasi (tab status, KPI, Permintaan baru)
- [x] Editor estimasi: material (stok warning) / labor / consumable + indirect %, upload gambar, Analisa gambar, totals HPP
- [x] Submit → Waiting Approval; Manager approve → Estimated, reject (alasan) → On Process; mode baca

## Penutup
- [x] Nav grup "Engineering" + route + i18n en/id
- [x] `pnpm check` lolos
- [x] Cek: engineering, engmgr, sales (Proceed + isi harga)
- [x] Update `docs/README.md`, merge `dev/006-engineering` → `main`

## Hasil pengecekan
- HPP: material (harga Inventory) + labor + consumable + indirect % → Total1/Total2/HPP/HPP-unit;
  contoh qty 2 → HPP 76.035.174, HPP/unit 38.017.587 (server = pratinjau editor).
- Alur: requested → simpan (on_process) → submit (waiting_approval) → Manager approve (estimated) / reject (on_process).
- Engineering tidak bisa approve estimasinya sendiri (403).
- Analisa gambar → 4 saran part dari master (simulated=true) → tambah ke material → HPP terhitung ulang live.
- Proceed to Quotation: item engineering harga 0 + costPerUnit = HPP/unit; editor quotation menampilkan
  "HPP/unit: Rp…"; Sales isi harga (95.000.000 → total 210.900.000 untuk qty 2 + PPN).
- Permintaan baru bisa dibuat Engineering (tombol) maupun dari Sales.

## Catatan implementasi
- `estimate` price request diganti ke rincian HPP (hapus unitPrice/leadTimeDays) — menyentuh 004/005
  (Proceed, normalizeLines, seed, editor quotation). `PriceRequestFormModal` dipindah ke
  `features/sales/components/` agar bisa dipakai Sales & Engineering tanpa melanggar batas `page()` router.
- Baris `item` di editor quotation kini harganya diisi Sales (sebelumnya terkunci dari estimasi).
- Analisa gambar = simulasi deterministik (seed dari nama file); parser CAD nyata menggantikan isi
  `POST /engineering/estimates/{id}/analyze` saat backend ada.
- Data demo lama: tekan **Reset data demo** agar estimasi rincian HPP & status baru terbentuk.

## Penyesuaian (dev/006b)
- Analisa gambar ditonjolkan sebagai titik mulai: saat material kosong & ada gambar, area Material
  menampilkan ajakan "Analisa gambar untuk mulai". Engineering cross-check (tambah/kurang) sebelum HPP final.
