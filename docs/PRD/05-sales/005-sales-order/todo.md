# Todo — 005 Sales: SO, Deliveries, Return

Status: **Draft**

## Peran per cabang
- [x] Akun: Sales Manager SBY/MDN, Accounting JKT/SBY/MDN, email sales cabang; kartu login urut per cabang
- [x] `scopeOf()` di mock sales; quotation & price request memakai cakupan cabang
- [x] Approve diskon hanya oleh Sales Manager cabang quotation (atau Superadmin)

## Mock
- [x] SO: dibuat otomatis saat Won, list/summary/detail, konfirmasi Ya/Tidak, cek stok, batal
- [x] Turunan qty kirim/terima/retur/sisa + status Terkirim sebagian/Terkirim (satu fungsi)
- [x] Surat jalan: buat (≤ sisa, tanpa jasa), konfirmasi, picking (`SALES_OUT`, 403/409), bukti terima, batal
- [x] Retur: buat dari SJ (≤ terkirim − diretur), terima (`RETURN_IN` stock/reject), SO pengganti, batal
- [x] Customer overview
- [x] Seed SO/SJ/retur (SJ & retur lewat `post()`)

## UI
- [x] Daftar SO (Customer/Engineering, tab status, KPI) + detail SO (sisa, stok cabang, konfirmasi + minta transfer, batal)
- [x] Daftar & detail surat jalan (aksi per status, bukti terima foto + nama, cetak SJ)
- [x] Retur: daftar, form dari SJ, terima, SO pengganti
- [x] Customer 360
- [x] Quotation: nomor SO menggantikan "Menunggu SO"

## Penutup
- [x] Nav + route + i18n en/id
- [x] `pnpm check` lolos
- [x] Cek: sales-surabaya, salesmgr-surabaya, wh-jakarta, admin
- [x] Update `docs/README.md`, merge `dev/005-sales-order` → `main`

## Hasil pengecekan
- Cakupan cabang: Sales Manager Surabaya hanya melihat & menyetujui dokumen Surabaya; dokumen cabang lain 404.
- Won → SO otomatis; "PO tidak sesuai" → SO batal + quotation kembali Negotiation.
- SJ melebihi sisa → 422; gudang cabang lain tidak bisa mengakses SJ (404, di luar cakupan); picking
  oleh gudang cabang SJ mengurangi stok (3 → 2); bukti terima tanpa foto → 422; SO → Terkirim sebagian.
- Retur salah part → stok kembali (2 → 3) setelah diterima gudang; retur melebihi → 422; SO pengganti terbuat.
- Nomor SJ/transfer/SO unik setelah seed (urutan nomor kini disimpan per periode).

## Catatan implementasi
- Penerbit nomor (`issueNumber`) kini menyimpan urutan **per periode**, jadi nomor tanggal lampau bisa
  diterbitkan dalam urutan apa pun tanpa nomor ganda (dibutuhkan seed lintas modul).
- Seed: kekurangan stok untuk pengiriman lama diisi transfer dari pusat (dokumen transfer sungguhan)
  dan, bila perlu, pembelian di pusat — riwayat stok tetap konsisten.
- Akses gudang ke SJ cabang lain menghasilkan 404 (dokumen di luar cakupan), bukan 403 seperti di spec.
- Superadmin membuka ulang quotation Won tidak membatalkan SO-nya (perlu dibatalkan manual) — cukup untuk demo.
- Data demo lama: tekan **Reset data demo** (akun baru & email sales cabang berubah).
