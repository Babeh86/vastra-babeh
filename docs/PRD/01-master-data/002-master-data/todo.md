# Todo — 002 Master Data

Status: **Selesai**

## Fondasi
- [x] Scaffold `master` (ditulis manual mengikuti pola `customers`; generator dilewati karena id menu `master` sudah dipakai grup)
- [x] Mock referensi (uom, kategori, material) + halaman Referensi (tab, list biasa — bukan `ConfigTableEditor`)
- [x] Cabang & Lokasi: api/mock/halaman (3 cabang, Jakarta `isProduction`, lokasi nested di form cabang)
- [x] `MasterListPage` generik; Customers dipindah & `features/customers` dihapus

## Master
- [x] Supplier (CRUD, impor/ekspor)
- [x] Jasa (CRUD)
- [x] Part (CRUD, minQty per cabang, impor/ekspor) — kartu stok per cabang ditunda ke 003 (belum ada stok)
- [x] Mesin & Workstation (hanya cabang produksi — 422 dari mock)
- [x] Role & Izin (`/master/permissions`, 11 role bawaan tak bisa dihapus)
- [x] User (email unik, ubah peran hanya Superadmin, password tidak pernah dikirim balik)
- [x] 13 akun demo di `mocks/master/users.mock.ts` (→ `mocks/users.ts`) + `demo-accounts.ts` + label `app:demo.*`

## Penutup
- [x] Nav + route + launchpad; izin `master.*.read` untuk semua peran, write sesuai spec
- [x] Seed: 70 part, 15 jasa, 30 customer, 20 supplier, 11 mesin/WS, 3 cabang + lokasi, 12 jabatan
- [x] Semua teks en + id (`pnpm check:i18n`)
- [x] `pnpm check` lolos (1 warning lama di `mocks/sales/quotations.mock.ts`)
- [x] Cek UI di `pnpm dev`: admin, purchasing (Part tulis, User baca), sales/ppic (Part baca)
- [x] Update `docs/README.md`, merge `dev/002-master-data` → `main`

## Revisi dari keputusan 007–011 (GitHub epic #1, issues #3–#8)
- [x] **Jabatan operator + tarif khusus per workstation** (#3) — `workstationRates`, editor tabel, helper `rateFor()` untuk 006/008
- [x] **Detail Part: riwayat harga beli & stok tercadang per project** (#4) — `GET /master/parts/{id}/price-history` & `/reservations` + panel di form
- [x] **Peran & izin** (#5) — domain `finance.value.read` (PPIC/Production tanpa nilai uang), peran `accounting_center`, `approverFor()`; `useCanSeeMoney()` di `@ozwals/auth`
- [x] **Part: minQty per cabang & penjagaan margin** (#6) — kolom Margin + peringatan margin ≤ 0; harga jual tidak diubah otomatis
- [x] **Impor/Ekspor CSV** (#7) — laporan kegagalan **per baris**; ekspor mengikuti filter
- [x] **Aturan in-use 409 & nonaktifkan** (#8) — registry `registerInUse`, dialog "Nonaktifkan"; perbaikan bug `row-actions` stopPropagation

## Penyimpangan dari spec (disengaja, lebih sederhana)
- Impor CSV tidak lewat endpoint `/master/parts/import`; client mengirim `POST` per baris lewat `ImportWizard`, jadi validasi tetap di server.
- Ekspor = unduh CSV langsung dari baris yang tampil, tanpa `ExportDialog`.
- Referensi kecil memakai `MasterListPage` biasa, bukan `ConfigTableEditor` (terlalu berat untuk code+name).
- Lokasi disimpan nested di dokumen cabang, bukan endpoint `/master/locations` sendiri.
- Perbaikan sampingan: `scripts/check-i18n.mjs` & `scripts/new-module.mjs` memakai `fileURLToPath` (sebelumnya gagal di Windows bila path berisi spasi).
