# Todo â€” 012 AP: Menunggu Invoice â†’ Posted

- [x] Status `awaiting_invoice` (label, warna), field `paymentTermDays`, `invoiceNumber`, `invoiceDate`, `dueDate`
- [x] Draft AP dibuat saat GR disetujui (di mock approve, lihat Purchase 012)
- [x] Mock: `POST /accounting/payables/{id}/post` â€” nomor & tanggal wajib, tanggal tidak sebelum tanggal GR, jatuh tempo = tanggal invoice + termin
- [x] Ringkasan AP (`apTotal`, `overdueAp`) mengecualikan `awaiting_invoice`
- [x] Halaman AP: jatuh tempo "â€”" untuk menunggu invoice; tombol "Catat invoice"
- [x] Dialog catat invoice (`PostInvoiceDialog`) dengan validasi & `fieldErrors`
- [x] Kunci i18n en + id
- [x] `pnpm check` lolos
- [x] Verifikasi di browser: AP baru tampil "Menunggu invoice"; catat invoice â†’ "Diposting" dengan jatuh tempo benar
- [x] Verifikasi ringkasan AP tidak berubah sebelum invoice dicatat
- [x] Verifikasi 422 saat nomor/tanggal invoice kosong
