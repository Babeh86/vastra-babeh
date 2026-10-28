# Plan — 009 Purchase · Terminal Penawaran Vendor

Status: **Disetujui** · Rujukan: [spec.md](spec.md)

## Keputusan teknis
- **Putaran penawaran** disimpan sebagai koleksi `quoteRounds`: satu baris per putaran
  (`round` 0 = penawaran awal, 1.. = negosiasi), berisi `token`, `expiresAt`, `status`
  (`open|closed`). Link lama ditutup saat putaran baru dibuat → vendor tidak bisa kirim ke link lama.
- **Penawaran vendor** disimpan sebagai koleksi `vendorSubmissions` (bukan `VendorQuote` yang lama):
  `roundId`, `requestId`, `vendorName`, file PDF (nama/ukuran/tipe), angka hasil "baca PDF"
  (`total`, `leadTimeDays`, `paymentTermDays`), `items` per baris, dan `submittedAt`. Kirim ulang oleh
  vendor yang sama pada putaran yang sama **menimpa** baris lamanya.
- **Rangkuman** dihitung di klien dari daftar penawaran (termurah, tercepat, selisih) — tidak disimpan,
  supaya selalu konsisten. **Kesimpulan** disimpan di dokumen `quoteConclusion` per permintaan dan bisa
  diedit.
- **Link publik** = token acak 12 karakter; rute UI `/vendor/quote/:token` di luar `ProtectedRoute`.
  Endpoint `/public/quotes/*` tidak memakai `requireAuth`.
- **PO** dibuat lewat `purchaseOrders.insert` dengan `issueNumber("purchaseOrder", "JKT")`, status
  `created`, lalu approval yang sudah ada dipakai apa adanya.

## File yang disentuh

| File | Perubahan |
|---|---|
| `apps/prototype/src/mocks/erp/quote.ts` *(baru)* | tipe `QuoteRound`, `VendorSubmission`, `QuoteConclusion`; `buildQuoteSeed()` |
| `apps/prototype/src/mocks/erp/state.ts` | koleksi `quoteRounds`, `vendorSubmissions`, `quoteConclusions` |
| `apps/prototype/src/mocks/purchase.mock.ts` | endpoint terminal, link, negosiasi, kesimpulan, buat PO, dan `/public/quotes/*` |
| `apps/prototype/src/features/purchase/quote-terminal.api.ts` *(baru)* | tipe + client + hooks (terminal & publik) |
| `apps/prototype/src/features/purchase/pages/QuoteTerminalPage.tsx` *(baru)* | daftar terminal + kartu klik |
| `apps/prototype/src/features/purchase/pages/QuoteTerminalDetailPage.tsx` *(baru)* | detail: link, tabel penawaran, rangkuman, negosiasi, buat PO |
| `apps/prototype/src/features/purchase/pages/PublicQuotePage.tsx` *(baru)* | halaman vendor tanpa login |
| `apps/prototype/src/app/router.tsx` | rute `/purchase/quotes`, `/purchase/quotes/:id`, `/vendor/quote/:token` (publik) |
| `apps/prototype/src/app/navigation.tsx` | menu **Terminal penawaran** |
| `apps/prototype/src/features/purchase/pages/PurchaseOrdersPage.tsx` | baris & kartu bisa diklik (detail PO) |
| `apps/prototype/src/features/purchase/pages/PurchaseRequestsPage.tsx` | baris bisa diklik + kartu bisa diklik |
| `apps/prototype/src/features/purchase/pages/PurchaseOrderPage.tsx` *(baru)* | detail PO (baris, vendor, approval) |
| `apps/prototype/src/locales/{en,id}/purchase.json`, `app.json` | key terminal & halaman vendor |

## Langkah
1. **Model & seed** — putaran, penawaran (3 vendor, 1 permintaan dengan putaran negosiasi), kesimpulan.
2. **Backend** — terminal list/detail, link buat/tutup, negosiasi, simpan kesimpulan, buat PO, dan
   dua endpoint publik (lihat & kirim penawaran) + validasi token kedaluwarsa.
3. **UI internal** — terminal & detail (kartu/baris klik, salin link, PDF, pilih & buat PO).
4. **UI publik** — halaman vendor: rincian item, upload PDF, isi total/lead time/termin, kirim ulang.
5. **Klik-able menyeluruh** — kartu & baris di Permintaan, PO, dan Terminal.
6. **i18n**, `pnpm check`, e2e: buat link → kirim penawaran → rangkuman → negosiasi → PO.
