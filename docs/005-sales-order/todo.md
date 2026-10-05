# Todo — 005 Sales: SO, Deliveries, Return

## Peran per cabang
- [ ] Akun: Sales Manager SBY/MDN, Accounting JKT/SBY/MDN, email sales cabang; kartu login urut per cabang
- [ ] `scopeOf()` di mock sales; quotation & price request memakai cakupan cabang
- [ ] Approve diskon hanya oleh Sales Manager cabang quotation (atau Superadmin)

## Mock
- [ ] SO: dibuat otomatis saat Won, list/summary/detail, konfirmasi Ya/Tidak, cek stok, batal
- [ ] Turunan qty kirim/terima/retur/sisa + status Terkirim sebagian/Terkirim (satu fungsi)
- [ ] Surat jalan: buat (≤ sisa, tanpa jasa), konfirmasi, picking (`SALES_OUT`, 403/409), bukti terima, batal
- [ ] Retur: buat dari SJ (≤ terkirim − diretur), terima (`RETURN_IN` stock/reject), SO pengganti, batal
- [ ] Customer overview
- [ ] Seed SO/SJ/retur (SJ & retur lewat `post()`)

## UI
- [ ] Daftar SO (Customer/Engineering, tab status, KPI) + detail SO (sisa, stok cabang, konfirmasi + minta transfer, batal)
- [ ] Daftar & detail surat jalan (aksi per status, bukti terima foto + nama, cetak SJ)
- [ ] Retur: daftar, form dari SJ, terima, SO pengganti
- [ ] Customer 360
- [ ] Quotation: nomor SO menggantikan "Menunggu SO"

## Penutup
- [ ] Nav + route + i18n en/id
- [ ] `pnpm check` lolos
- [ ] Cek: sales-surabaya, salesmgr-surabaya, wh-jakarta, admin
- [ ] Update `docs/README.md`, merge `dev/005-sales-order` → `main`
