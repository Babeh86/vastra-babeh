# Plan — 004 Sales: Quotation

Status: **Draft**

Branch: `dev/004-sales-quotation`

## Pendekatan
Satu feature `features/sales` (nanti juga menampung SO, Deliveries, Return di 005) dan satu mock
`mocks/sales/`. Hitungan quotation ditulis **sekali sebagai fungsi murni** `computeQuotation()`
di `packages/utils` (pakai Decimal BigInt yang sudah ada), dipakai editor (pratinjau langsung)
dan mock (angka resmi) — pola yang sama dengan `formatDocNumber`.

Ready/Indent dihitung **server** saat dokumen dibaca/disimpan (dari saldo `stock` + `fg` per
cabang di `mocks/inventory/state.ts`), dan editor membaca stok per part lewat satu query
`GET /inventory/stock?partId=` supaya keterangan ikut berubah saat qty diubah.

Editor memakai komponen yang ada: `LineItemsGrid` (mode edit; kolom qty bisa diubah, harga
hanya untuk baris custom), `TotalsPanel`, `PageLayout` (rail kanan: status + riwayat), `Section`,
`FieldGroup`, `ActivityTrail`, `RevisionCompare`, `PrintPreview`. Pemilih part/jasa = dialog
pencarian kecil (`SearchableSelect` + stok per cabang).

Revisi: dokumen menyimpan `revision` (0, 1, 2…) dan `revisions[]` berisi salinan isi sebelum
diedit; nomor tampil `base` + `-R{n}`.

## Model (mock)
```
QuotationRow {
  id, number, revision, kind: customer|engineering, status, customerId, branchId, salesId,
  date, validUntil, lines[], discountPct, ppn: boolean, totals {subtotalParts, subtotalServices,
  subtotalCustom, subtotal, discount, dpp, ppnAmount, total}, terms {...}, notes,
  priceRequestId?, po? {number, date, fileName}, lost? {reason, note},
  approval? {requestedAt, by, decidedAt?, decidedBy?, note?},
  revisions: [{revision, savedAt, by, lines, discountPct, ppn, totals, terms}],
  activity: [{at, userId, userName, action, note?}], createdAt, updatedAt
}
Line { id, type: part|service|custom|item, refId?, name, uom, qty, unitPrice, amount, availability? [{branchId, qty}] }
PriceRequestRow { id, number, customerId, title, qty, materialId, files[{name,size,type}], note,
  status: estimation_on_process|estimated|quoted, estimate? {unitPrice, leadTimeDays, note, by, at},
  quotationId?, salesId, createdAt }
```
Nomor price request memakai penomoran baru `priceRequest` (`PRQ/{YYYY}/{MM}/{SEQ:4}`).

## File yang disentuh
```
packages/utils/src/quotationMath.ts        computeQuotation(lines, discountPct, ppn, ppnRate) — murni
apps/prototype/src/
  mocks/sales/
    quotations.mock.ts    koleksi, aturan (status, diskon per peran, kepemilikan), endpoint
    priceRequests.mock.ts koleksi + endpoint + proceed
    seed.ts               30 quotation + 5 price request (deterministik)
    availability.ts       ready/indent per baris dari saldo gudang
    index.ts
  mocks/settings.mock.ts  + docType priceRequest
  features/sales/
    sales.api.ts                  kontrak + hooks quotation & price request
    lib.ts                        label status, tone, helper peran
    components/NewQuotationDialog.tsx   pilih Customer / Engineering
    components/QuotationLines.tsx       LineItemsGrid edit/baca + pemilih part/jasa/custom
    components/QuotationPrint.tsx       layout PDF
    components/WinDialog.tsx, LoseDialog.tsx, ApprovalDialog.tsx
    components/PriceRequestFormModal.tsx
    pages/QuotationsPage.tsx      P-02
    pages/QuotationPage.tsx       P-04 (baru / edit / baca + aksi)
    pages/PriceRequestsPage.tsx   P-02
  locales/{en,id}/sales.json + core/i18n.ts
  app/navigation.tsx  grup "Penjualan": Quotation, Permintaan estimasi
  app/router.tsx      4 route
```

## Langkah
1. `computeQuotation()` + penomoran `priceRequest`.
2. Mock: availability, quotations (CRUD + transisi + aturan), price requests, seed.
3. `sales.api.ts` + daftar quotation (tab, KPI, filter, dialog baru).
4. Editor quotation jalur Customer: kepala, baris (part/jasa/custom, Ready/Indent), hitungan,
   T&C, simpan draft/simpan/ajukan approval.
5. Mode baca + aksi: kirim (PDF + mailto), revisi (+ bandingkan), win (PO), lost, hapus,
   duplikat, approve/reject; riwayat.
6. Price request: daftar + form + Proceed → editor jalur Engineering.
7. Nav, i18n en+id, `pnpm check`; cek UI: sales (milik sendiri, diskon 8% → approval),
   salesmgr (approve; 20% ditolak), admin; update docs; merge.

## Risiko
- Editor dokumen paling kompleks sejauh ini → batasi: satu halaman, satu form state lokal
  (bukan react-hook-form per baris), validasi utama di server (422 ditampilkan per baris).
- Konsistensi angka UI vs server → satu fungsi hitung bersama.
