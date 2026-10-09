# Todo — 004 Sales: Quotation

Status: **Draft**

## Inti
- [x] `computeQuotation()` di `packages/utils` (subtotal per jenis, diskon %, DPP, PPN 11%, total)
- [x] Penomoran `priceRequest` di Settings

## Mock
- [x] Availability Ready {cabang} / Indent dari saldo gudang
- [x] Quotation: CRUD, finalize (approval bila diskon > batas), approve/reject, send, revisi, win (PO), lose, duplicate, hapus Draft
- [x] Aturan: harga part/jasa dari master, batas diskon per peran, Sales hanya miliknya, Won/Lost final
- [x] Price request: create, list, proceed → quotation Engineering
- [x] Seed 30 quotation + 5 price request

## UI
- [x] Daftar quotation: tab status, KPI klik, filter, cari, dialog Customer/Engineering, duplikat
- [x] Editor Customer: kepala, baris part/jasa/custom + Ready/Indent, hitungan live, T&C
- [x] Mode baca + aksi sesuai status, riwayat, revisi + bandingkan
- [x] Cetak PDF + kirim (`mailto:`)
- [x] Win (PO), Lost (alasan), approval Manager
- [x] Price request: daftar + form upload + Proceed to Quotation (editor jalur Engineering)

## Penutup
- [x] Nav grup "Penjualan" + route + i18n en/id
- [x] `pnpm check` lolos
- [x] Cek UI: sales, salesmgr, admin
- [x] Update `docs/README.md`, merge `dev/004-sales-quotation` → `main`

## Hasil pengecekan
- Sales hanya melihat quotation miliknya (daftar & detail → 404 untuk milik orang lain).
- Harga part/jasa selalu dari master (client mengirim harga 1 → server memakai harga jual).
- Diskon 8% oleh Sales → Menunggu approval → disetujui Sales Manager; Sales tidak bisa approve (403);
  diskon 20% ditolak 422 (batas Manager 15%).
- Kirim → Negotiation; revisi → nomor `-R1` + snapshot lama; Won tanpa PO → 422; hapus selain Draft → 409.
- Proceed to Quotation dari estimasi → quotation Engineering dengan harga & delivery time dari estimasi.
- Editor: ubah qty langsung mengubah Ready/Indent & total; total server sama persis dengan pratinjau.
- PDF berkop perusahaan + `mailto:` ke email customer.

## Catatan
- `FormModal` di `packages/platform-ui` masih berteks Inggris tetap ("Cancel", "Saving…", "Delete") —
  diajukan sebagai tugas terpisah (perbaikan di boilerplate).
- Data demo lama: tekan **Reset data demo** agar quotation & permintaan estimasi contoh muncul.
