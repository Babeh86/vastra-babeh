# Todo — 002 Master Data + Settings

## Fondasi
- [x] Scaffold `master` & `settings` (ditulis manual mengikuti pola `customers`; generator dilewati karena id menu `master` sudah dipakai grup)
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

## Settings
- [x] `formatDocNumber()` + `periodKey()` di `packages/utils` — pratinjau UI dan `next` di mock memakai fungsi yang sama
- [x] api/mock settings: company, numbering (13 docType), sales, ppic, engineering, accounting
- [x] Halaman Settings dengan tab per bagian, Simpan per bagian, hanya `settings.config.manage`
- [x] `POST /settings/numbering/{docType}/next` menaikkan & reset per periode

## Penutup
- [x] Nav + route + launchpad; izin `master.*.read` untuk semua peran, write sesuai spec
- [x] Seed: 64 part, 15 jasa, 30 customer, 20 supplier, 11 mesin/WS, 3 cabang + 12 lokasi
- [x] Semua teks en + id (`pnpm check:i18n`)
- [x] `pnpm check` lolos (10 warning tersisa semuanya dari modul `mfg` bawaan)
- [x] Cek UI di `pnpm dev`: admin (Part, Jasa 422, Settings penomoran + simpan) dan purchasing (menu terbatas, Part bisa tulis, User hanya baca)
- [x] Update `docs/README.md`, merge `dev/002-master-data` → `main`

## Penyimpangan dari spec (disengaja, lebih sederhana)
- Kode izin Settings `settings.config.manage` (tipe `PermissionCode` wajib 3 segmen).
- Impor CSV tidak lewat endpoint `/master/parts/import`; client mengirim `POST` per baris lewat `ImportWizard`, jadi validasi tetap di server.
- Ekspor = unduh CSV langsung dari baris yang tampil, tanpa `ExportDialog`.
- Referensi kecil memakai `MasterListPage` biasa, bukan `ConfigTableEditor` (terlalu berat untuk code+name).
- Lokasi disimpan nested di dokumen cabang, bukan endpoint `/master/locations` sendiri.
- Perbaikan sampingan: `scripts/check-i18n.mjs` & `scripts/new-module.mjs` memakai `fileURLToPath` (sebelumnya gagal di Windows bila path berisi spasi).
