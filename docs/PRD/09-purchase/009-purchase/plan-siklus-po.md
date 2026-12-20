# Plan — 009 Purchase · Rilis Siklus PO

Status: **Disetujui** · Rujukan: [spec-siklus-po.md](spec-siklus-po.md)

## Keputusan teknis
- **Data vendor disalin saat PO dibuat** di handler `POST /purchase/quote-requests/{id}/orders` dan
  `createOrderForQuotation` (jalur quotation) — supaya PO lama juga punya data lengkap.
- **AP draft** memakai koleksi `payables` yang sudah ada (Accounting). Dibuat dari PO yang ditutup
  sebesar nilai diterima; idempotent dengan memeriksa `poNumber` yang sudah ada.
- **Nilai diterima** diambil dari Goods Receipt per PO (`received − reject` per baris) dikali harga PO.
- Kirim & tutup = transisi status + jejak; tidak mengubah stok.

## File yang disentuh

| File | Perubahan |
|---|---|
| `apps/prototype/src/features/purchase/purchase.api.ts` | `vendor` (alamat/kontak/termin), `dueDate`, `sentAt/sentBy`, `closedAt/closedBy/closeReason`, `sendPurchaseOrder`, `closePurchaseOrder` + hooks |
| `apps/prototype/src/mocks/erp/purchase.ts` | PO seed: salin data vendor + `dueDate` |
| `apps/prototype/src/mocks/purchase.mock.ts` | `POST /orders/:id/send`, `POST /orders/:id/close` (+ draft AP), salin vendor saat buat PO |
| `apps/prototype/src/mocks/erp/link.ts` | PO dari quotation ikut menyalin data vendor |
| `apps/prototype/src/features/purchase/components/PurchaseOrderPrint.tsx` *(baru)* | Surat PO |
| `apps/prototype/src/features/purchase/pages/PurchaseOrderPage.tsx` | Tombol Setujui / Kirim / Tutup / Cetak, info vendor & termin, ringkasan diterima |
| `apps/prototype/src/locales/{en,id}/purchase.json` | Key PO baru |

## Langkah
1. **Model** — field vendor & tanggal di `PurchaseOrder`, seed ikut terisi.
2. **Backend** — `send`, `close` (+ validasi & draft AP), salin vendor saat PO dibuat.
3. **UI** — detail PO + surat cetak.
4. **i18n**, `pnpm check`, e2e: kirim → status sent → cetak → tutup (wajib alasan bila belum penuh) → AP draft muncul.
