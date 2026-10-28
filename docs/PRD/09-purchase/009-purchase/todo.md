# Todo — 009 Purchase · Terminal Penawaran Vendor

## Model & seed
- [x] Tipe `QuoteRound`, `VendorSubmission`, `QuoteConclusion` (`mocks/erp/quote.ts`)
- [x] Koleksi `quoteRounds`, `vendorSubmissions`, `quoteConclusions` di `erp/state.ts`
- [x] Seed: 4 permintaan dengan penawaran (2–3 vendor), 1 permintaan punya putaran negosiasi
- [x] Seed: 1 permintaan sudah jadi PO (untuk contoh PO dari terminal)
- [x] Kesimpulan contoh untuk permintaan yang penawarannya lengkap

## Backend
- [x] `GET /purchase/quote-requests` (terminal, filter status & pencarian)
- [x] `GET /purchase/quote-requests/{id}` (detail + penawaran + putaran + kesimpulan)
- [x] `POST /purchase/quote-requests/{id}/link` (token, expiresAt)
- [x] `POST /purchase/quote-requests/{id}/link/close`
- [x] `PUT /purchase/quote-requests/{id}/conclusion`
- [x] `POST /purchase/quote-requests/{id}/negotiate` (tutup link lama, putaran baru)
- [x] `POST /purchase/quote-requests/{id}/orders { quoteId }` → PO `created`
- [x] `GET /public/quotes/{token}` (tanpa auth; 410 bila kedaluwarsa/ditutup)
- [x] `POST /public/quotes/{token}/submissions` (tanpa auth; validasi token & PDF)

## UI internal
- [x] `QuoteTerminalPage`: kartu (klik filter) + tabel klik baris
- [x] `QuoteTerminalDetailPage`: link (buat/salin/tutup), tabel penawaran, rangkuman & kesimpulan editable
- [x] Aksi **Minta negosiasi** + riwayat putaran
- [x] Aksi **Pilih & buat PO** + tautan ke PO
- [x] `PurchaseOrderPage` (detail PO) + baris/kartu PO bisa diklik
- [x] Permintaan: baris & kartu bisa diklik

## UI publik
- [x] `PublicQuotePage` di `/vendor/quote/:token` (tanpa login)
- [x] Upload PDF + isi total/lead time/termin + kirim ulang
- [x] Pesan link tidak berlaku (kedaluwarsa/ditutup)

## Penutup
- [x] Menu **Terminal penawaran** + rute
- [x] i18n en + id
- [x] `pnpm check` lolos
- [x] E2E: buat link → kirim penawaran → rangkuman → negosiasi (link baru) → pilih → PO
- [x] E2E: link lama tidak bisa dipakai setelah negosiasi
