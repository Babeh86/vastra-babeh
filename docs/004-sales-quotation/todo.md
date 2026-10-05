# Todo — 004 Sales: Quotation

## Inti
- [ ] `computeQuotation()` di `packages/utils` (subtotal per jenis, diskon %, DPP, PPN 11%, total)
- [ ] Penomoran `priceRequest` di Settings

## Mock
- [ ] Availability Ready {cabang} / Indent dari saldo gudang
- [ ] Quotation: CRUD, finalize (approval bila diskon > batas), approve/reject, send, revisi, win (PO), lose, duplicate, hapus Draft
- [ ] Aturan: harga part/jasa dari master, batas diskon per peran, Sales hanya miliknya, Won/Lost final
- [ ] Price request: create, list, proceed → quotation Engineering
- [ ] Seed 30 quotation + 5 price request

## UI
- [ ] Daftar quotation: tab status, KPI klik, filter, cari, dialog Customer/Engineering, duplikat
- [ ] Editor Customer: kepala, baris part/jasa/custom + Ready/Indent, hitungan live, T&C
- [ ] Mode baca + aksi sesuai status, riwayat, revisi + bandingkan
- [ ] Cetak PDF + kirim (`mailto:`)
- [ ] Win (PO), Lost (alasan), approval Manager
- [ ] Price request: daftar + form upload + Proceed to Quotation (editor jalur Engineering)

## Penutup
- [ ] Nav grup "Penjualan" + route + i18n en/id
- [ ] `pnpm check` lolos
- [ ] Cek UI: sales, salesmgr, admin
- [ ] Update `docs/README.md`, merge `dev/004-sales-quotation` → `main`
