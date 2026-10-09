# Plan — 006 Engineering

Status: **Draft**

Branch: `dev/006-engineering`

## Pendekatan
Engineering adalah **lapisan layar di atas price request** yang sudah ada di `mocks/sales`. Perubahan
data (status + bentuk `estimate`) dilakukan di `mocks/sales/core.ts`; handler estimasi di file mock
baru `mocks/sales/estimates.mock.ts` (memakai koleksi `priceRequests` yang sama). Feature UI baru
`features/engineering`.

Hitungan HPP ditulis **sekali** sebagai fungsi murni `computeEstimate()` di `packages/utils` (pola
`computeQuotation`), dipakai editor (pratinjau) dan mock (angka resmi).

Harga item engineering kini diisi Sales: ubah `normalizeLines` agar menerima harga `item` dari client,
dan izinkan edit harga baris `item` di editor quotation (004) + tampilkan HPP/unit sebagai catatan.

Analisa gambar = endpoint mock deterministik (faker di-seed dari nama file) yang memilih beberapa part
plat/profil/fastener dari master + qty; dialog tinjau menambah ke baris material.

## Model (mock) — `estimate` baru
```
Estimate {
  material: [{ id, partId, qty }]                 // harga & nama dari master saat hitung
  labor:    [{ id, desc, people, hours, rate }]
  consumable: [{ id, desc, amount }]
  indirect: { overheadPct, adminPct, depreciationPct, safetyPct, maintenancePct }  // prefill Settings
  drawings: [{ name, size, type }]
  total1, total2, hpp, hppPerUnit                  // dari server
  by, at
}
PriceRequestStatus = requested | on_process | waiting_approval | estimated | quoted
```
`estimate.unitPrice`/`leadTimeDays` dihapus → sesuaikan Proceed-to-Quotation & editor quotation.

## computeEstimate(estimate, qty, parts) → { lines amounts, total1, total2, hpp, hppPerUnit }
Material amount = qty × harga Inventory part; labor = people×hours×rate; consumable = amount;
Total1 = Σ; Total2 = Σ(Total1 × pct%); HPP = Total1+Total2; hppPerUnit = HPP/qty. Decimal, bulat rupiah.

## File yang disentuh
```
packages/utils/src/estimateMath.ts          computeEstimate() + tipe
apps/prototype/src/
  mocks/sales/core.ts        PriceRequestStatus baru; tipe Estimate; hapus unitPrice/leadTime
  mocks/sales/estimates.mock.ts  GET list/summary/{id}, PUT (hitung+simpan), submit/approve/reject, analyze
  mocks/sales/quotations.mock.ts Proceed: item harga 0, deliveryTime/minOrder kosong, bawa hpp
  mocks/sales/core.ts normalizeLines: item unitPrice dari client (tak dipaksa dari estimate)
  mocks/sales/seed.ts        migrasi estimate ke rincian HPP; status requested/on_process/waiting/estimated/quoted
  mocks/sales/index.ts       daftarkan estimateHandlers
  features/engineering/
    engineering.api.ts        tipe Estimate + hooks (list, detail, save, submit, approve, reject, analyze)
    lib.ts                    label status + tone
    components/EstimateEditor.tsx  (material/labor/consumable grids + indirect + totals)
    components/AnalyzeDialog.tsx
    pages/EstimatesPage.tsx   P-02
    pages/EstimatePage.tsx    P-04 (editor + approval)
  features/sales/pages/QuotationPage.tsx   baris item: harga editable + catatan HPP/unit
  features/sales/sales.api.ts  PriceRequest.estimate tipe baru (breakdown)
  locales/{en,id}/engineering.json (+ core/i18n.ts); app/navigation.tsx (grup Engineering);
  app/router.tsx (2 route)
```

## Langkah
1. `computeEstimate` + tipe Estimate baru di core; migrasi seed (estimate rincian + status).
2. `estimates.mock.ts`: list/summary/detail/save/submit/approve/reject/analyze; daftarkan.
3. Sesuaikan Proceed + normalizeLines + editor quotation (harga item oleh Sales + HPP/unit).
4. `engineering.api.ts` + daftar estimasi (tab, KPI, permintaan baru).
5. Editor estimasi (grids material/labor/consumable, indirect, analisa gambar, upload) + submit.
6. Approval (Manager approve/reject) + mode baca + link quotation.
7. Nav, i18n, `pnpm check`; cek: engineering (hitung, submit, tak bisa approve), engmgr (approve/reject),
   sales (Proceed → isi harga, lihat HPP/unit); docs; merge.

## Risiko
- Mengubah bentuk `estimate` menyentuh 004/005 (Proceed, seed, editor quotation) → kerjakan langkah 1&3
  bersama, jalankan `pnpm check` sebelum lanjut UI.
- Harga item quotation yang dulu terkunci kini editable → pastikan quotation Customer tak terpengaruh
  (hanya baris `item` yang berubah perilaku).
