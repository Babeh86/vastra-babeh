# Todo â€” 013 Tugas Gudang

## Mock & kontrak
- [x] Filter `q/kind/branchId/from/to` pada `GET /warehouse/tasks`
- [x] `GET /warehouse/tasks/summary` dari dokumen sumber per cabang
- [x] `GET /warehouse/tasks/history` (100 terbaru, pelaku + waktu)
- [x] Koleksi `taskMeta` + `PUT /warehouse/tasks/{id}/meta` (validasi prioritas)
- [x] `POST /warehouse/bon-pengambilan/{id}/approve` partial + bukti terima (422 lengkap)
- [x] `POST /warehouse/bon-simpan/{id}/receive` mencatat `receivedBy`/`receivedAt`
- [x] `GET /warehouse/bon-simpan/{id}`
- [x] Seed: field baru bon + contoh penugasan/prioritas

## UI
- [x] Pencarian + filter jenis/cabang/tanggal di layar tugas
- [x] Tab **Selesai** dengan hasil, pelaku, waktu
- [x] Kolom prioritas & panel pemilik/catatan + `TaskMetaDialog`
- [x] Aksi **Catat penerimaan** (GR) dari baris tugas
- [x] Aksi **picking** (ceklis item + Selesai picking)
- [x] Dialog **Setujui sebagian** + bukti terima bon pengambilan
- [x] Halaman detail bon simpan + Terima (penerima otomatis)
- [x] Tombol aksi baris memakai `stopPropagation`

## Lintas
- [x] i18n en + id
- [x] `pnpm check` lolos
- [x] Verifikasi Chrome: GR, picking, partial + stok, riwayat, KPI, 403 PPIC, meta
- [x] Commit + merge ke `main` + update `docs/README.md`