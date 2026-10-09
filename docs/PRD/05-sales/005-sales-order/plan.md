# Plan — 005 Sales: SO, Deliveries, Return

Status: **Draft**

Branch: `dev/005-sales-order`

## Pendekatan
Tetap di feature `features/sales` dan mock `mocks/sales/`. Satu helper **cakupan per cabang**
(`scopeOf(user)` → semua / cabang / milik sendiri) dipakai semua dokumen penjualan, termasuk
quotation yang sudah ada — perbaikan mundur ke 004 cukup di satu tempat.

Angka turunan **dihitung saat dibaca, bukan disimpan**: qty terkirim/diretur/sisa per baris SO dan
status "Terkirim sebagian / Terkirim" dihitung dari surat jalan & retur yang ada. Yang disimpan
hanya status dasar SO (Open, Confirmed, Di PPIC, Cancelled) — tidak ada angka ganda yang bisa
tidak sinkron.

Stok selalu lewat `post()` milik gudang (picking → `SALES_OUT`, terima retur → `RETURN_IN`), dan
seed membuat surat jalan/retur lewat jalur yang sama supaya riwayat stok cocok.

UI memakai pola yang sudah ada: `PageShell` + `DataTable` (daftar), `PageLayout` + `LineItemsGrid`
read + `TotalsPanel` + `ActivityTrail` (detail), `FormModal` (buat SJ/retur, bukti terima),
`PrintPreview` (surat jalan).

## Model (mock)
```
SalesOrderRow { id, number, quotationId?, quotationNumber?, replacementOf?, kind, status: open|confirmed|in_ppic|cancelled,
  customerId, branchId, salesId, salesName, date, po {number,date,fileName}, lines[{id, type, refId?, name, uom, qty,
  unitPrice, amount}], discountPct, ppn, totals, terms, cancel? {reason, by, at}, activity[], createdAt }
  → dibaca: lines[].shipped/received/returned/remaining, displayStatus, deliveries[], returns[]
DeliveryRow { id, number, soId, branchId, customerId, status: waiting|picking|in_transit|received|returned|cancelled,
  lines[{soLineId, type, refId?, name, uom, qty}], shipTo, note?, pod? {receiverName, receivedAt, photo{name,size,type}, note?},
  cancel?, activity[], createdAt }
SalesReturnRow { id, number, deliveryId, soId, branchId, customerId, status: submitted|received|cancelled,
  lines[{soLineId, refId?, name, uom, qty, reason: wrong_part|reject}], note?, replacementSoId?, activity[], createdAt }
```

## File yang disentuh
```
apps/prototype/src/
  mocks/master/users.mock.ts      + Sales Manager SBY/MDN, Accounting JKT/SBY/MDN; email sales cabang
                                    sales-surabaya@ / sales-medan@; DEMO_USERS dengan id eksplisit, urut per cabang
  core/demo-accounts.ts + locales app.json (label kartu)
  mocks/sales/core.ts             + scopeOf(), canSee(), managerOfBranch(); tipe SO/SJ/retur
  mocks/sales/orders.mock.ts      SO: list/summary/detail/confirm/cancel/stock + createFromQuotation()
  mocks/sales/deliveries.mock.ts  SJ: create/confirm/pick/pod/cancel
  mocks/sales/returns.mock.ts     retur: create/receive/cancel/replacement-order
  mocks/sales/customers.mock.ts   GET /sales/customers/{id}/overview
  mocks/sales/quotations.mock.ts  pakai scopeOf; approve hanya manager cabang itu; win → buat SO
  mocks/sales/seed.ts + state.ts  + SO/SJ/retur seed (SJ & retur lewat post())
  features/sales/sales.api.ts     + kontrak & hooks SO, SJ, retur, overview
  features/sales/components/ConfirmOrderDialog.tsx, DeliveryFormModal.tsx, PodDialog.tsx,
                            DeliveryPrint.tsx, ReturnFormModal.tsx, CustomerLink.tsx
  features/sales/pages/OrdersPage.tsx, OrderPage.tsx, DeliveriesPage.tsx, DeliveryPage.tsx,
                       ReturnsPage.tsx (daftar + detail modal), CustomerPage.tsx
  features/sales/pages/QuotationsPage.tsx, QuotationPage.tsx  link ke SO
  locales/{en,id}/sales.json, app.json; app/navigation.tsx (+SO, Surat jalan, Retur); app/router.tsx
```

## Langkah
1. Akun & cakupan cabang: user baru, `scopeOf`, terapkan ke quotation & price request; approve
   hanya manager cabang itu.
2. Mock SO + `createFromQuotation` (dipanggil dari win), konfirmasi Ya/Tidak, cek stok, batal.
3. Mock SJ (buat ≤ sisa, konfirmasi, picking → `post`, bukti terima, batal) dan retur (buat,
   terima → `post`, SO pengganti). Seed SO/SJ/retur.
4. `sales.api.ts` + daftar & detail SO (konfirmasi dengan cek stok + minta transfer).
5. Daftar & detail SJ (aksi per status, bukti terima, cetak).
6. Retur (form dari SJ, terima, SO pengganti) + Customer 360 + link SO di quotation.
7. Nav, i18n, `pnpm check`; cek: sales-surabaya, salesmgr-surabaya (cakupan & approval),
   wh-jakarta (picking, 403 cabang lain), admin; docs; merge.

## Risiko
- Perubahan akun demo mengubah id/email → seed quotation & target penjualan memakai id (tetap),
  bukan email; data demo lama perlu **Reset data demo**.
- Derivasi status dari SJ/retur harus satu fungsi (`presentOrder`) yang dipakai daftar & detail.
