# Todo — 007 PPIC · Rilis Bon Pengambilan

## Model & backend
- [x] `BonPengambilan`: `issuedQty` per baris, `issuedAt`, `issuedBy`, `cancel`
- [x] Tipe `MaterialReturn` + koleksi `materialReturns` + seed (1 retur dari bon approved)
- [x] Seed bon: baris `approved` punya `issuedQty` (boleh sebagian) + `issuedAt/By`
- [x] `GET /ppic/bons/{id}` → detail + retur terkait
- [x] `POST /ppic/bons/{id}/cancel` (hanya `submitted`)
- [x] `POST /ppic/bons/{id}/returns` (validasi qty ≤ issued − sudah diretur)
- [x] `GET /ppic/returns` + `POST /ppic/returns/{id}/receive` (stok masuk) + `cancel`
- [x] `POST /warehouse/bon-pengambilan/{id}/approve` menerima `lines` (sebagian)

## UI PPIC
- [x] Halaman `PpicBonPage` (`/ppic/bons/:id`)
- [x] Tabel diminta vs dikeluarkan + selisih
- [x] Alasan penolakan + riwayat status
- [x] Tombol Batal (sebelum approve) dengan alasan
- [x] `ReturnDialog` + daftar retur di detail
- [x] `BonPrint` + tombol Cetak
- [x] Daftar bon: klik baris → detail, filter status, alasan penolakan di kolom status

## UI Gudang
- [x] Halaman `WarehouseBonPage` (`/warehouse/bon-pengambilan/:id`)
- [x] Tabel diminta vs stok vs qty disetujui (default min(diminta, stok))
- [x] Tombol Setujui (sebagian) + Tolak beralasan
- [x] Daftar retur sisa yang menunggu + tombol Terima retur
- [x] Layar Tugas Gudang menautkan ke halaman ini (dialog setujui dihapus)

## Penutup
- [x] i18n en + id (ppic & warehouse)
- [x] `pnpm check` lolos
- [x] E2E: approve sebagian → `issuedQty` & stok sesuai
- [x] E2E: batal sebelum approve berhasil, sesudah approve ditolak
- [x] E2E: retur dibuat PPIC → stok belum berubah → gudang terima → stok bertambah
