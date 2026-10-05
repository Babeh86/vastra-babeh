# Todo — 002 Master Data + Settings

## Fondasi
- [ ] Scaffold `master` & `settings` via generator, rombak ke struktur plan
- [ ] `master.types.ts` + mock referensi (uom, kategori, material) + halaman Referensi
- [ ] Cabang & Lokasi: api/mock/halaman (3 cabang, Jakarta `isProduction`)
- [ ] `MasterListPage` generik; Customers dipindah & lama dihapus

## Master
- [ ] Supplier (CRUD, impor/ekspor)
- [ ] Jasa (CRUD)
- [ ] Part (CRUD, minQty per cabang, kartu stok 0, impor/ekspor)
- [ ] Mesin & Workstation (hanya Jakarta — 422 dari mock)
- [ ] Role & Izin (`/master/permissions`, 11 role bawaan tak bisa dihapus)
- [ ] User (email unik, role hanya Superadmin)
- [ ] 13 akun demo di `mocks/users.ts` + `demo-accounts.ts` + label `app:demo.*`

## Settings
- [ ] `formatDocNumber()` di `packages/utils` + unit sanity (pratinjau sama dengan `next`)
- [ ] api/mock settings: company, numbering (13 docType), sales, ppic, engineering, accounting
- [ ] Halaman Settings dengan SectionNav, Simpan per bagian, hanya `settings.*.write`
- [ ] `POST /settings/numbering/{docType}/next` menaikkan & reset per periode

## Penutup
- [ ] Nav + route + launchpad; izin `master.*.read` untuk semua peran, write sesuai spec
- [ ] Seed: ≥60 part, 15 jasa, 30 customer, 20 supplier, 10 mesin/WS, 3 cabang + lokasi
- [ ] Semua teks en + id (`pnpm check:i18n`)
- [ ] `pnpm check` lolos
- [ ] Cek UI di `pnpm dev`: admin + purchasing + wh-surabaya
- [ ] Update `docs/README.md` (tabel fitur 002), merge `dev/002-master-data` → `main`
