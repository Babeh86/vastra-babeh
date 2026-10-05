# Plan — 002 Master Data + Settings

Branch: `dev/002-master-data`

## Pendekatan
Satu feature `master` (bukan 8 modul generator terpisah) supaya tipe rujukan (branch,
uom, …) satu sumber. Tiap objek master = satu trio file `api/queries/schema` + satu
halaman list, semuanya menyalin pola `customers`. Satu komponen lokal
`MasterListPage<T>` (PageShell + DataTable + FormModal + impor/ekspor) dipakai 8 layar
supaya tiap layar hanya mendefinisikan kolom, field form, dan hook query. Settings satu
feature terpisah karena izinnya berbeda.

Mock: satu file per objek (`mocks/master/*.mock.ts`) + `mocks/settings.mock.ts`, dengan
seed yang **saling merujuk** (part → uom/kategori/material/supplier; mesin → cabang
Jakarta; user → role + cabang). Urutan seed penting: referensi → cabang → supplier → part.

## File yang disentuh

```
apps/prototype/src/
  features/master/
    master.types.ts              tipe bersama: Branch, Uom, Category, Material (+ hook lookup)
    components/MasterListPage.tsx
    parts/{parts.api,parts.queries,parts.schema}.ts    pages/PartsPage.tsx
    services/…                                          pages/ServicesPage.tsx
    customers/… (pindahan dari features/customers)      pages/CustomersPage.tsx
    suppliers/…                                         pages/SuppliersPage.tsx
    machines/…                                          pages/MachinesPage.tsx
    branches/… (+ locations)                            pages/BranchesPage.tsx
    users/…                                             pages/UsersPage.tsx
    roles/… (+ /master/permissions)                     pages/RolesPage.tsx
    references/…                                        pages/ReferencesPage.tsx
  features/settings/
    settings.api.ts  settings.queries.ts  settings.schema.ts
    numbering.ts                 formatNumber(pattern, seq, date, branch) — murni, dipakai pratinjau
    pages/SettingsPage.tsx       SectionNav: company, numbering, sales, ppic, engineering, accounting
  mocks/master/{references,branches,parts,services,customers,suppliers,machines,users,roles}.mock.ts
  mocks/settings.mock.ts         + numbering next (pakai numbering.ts yang sama? → tidak: salin kecil ke mock-server util)
  mocks/users.ts                 13 akun demo + izin per peran (diturunkan dari roles seed)
  core/demo-accounts.ts          13 akun
  locales/{en,id}/master.json    (menggantikan customers.json)
  locales/{en,id}/settings.json
  core/i18n.ts  app/navigation.tsx  app/router.tsx
packages/mock-server/src/        tambah util `nextDocNumber()` bila perlu dipakai lintas mock
```

Hapus: `features/customers/`, `mocks/customers.mock.ts`, `locales/*/customers.json`.

## Langkah
1. **Scaffold**: `pnpm new:module master --id "Master Data" --en "Master Data"` dan
   `pnpm new:module settings --id "Pengaturan" --en "Settings"` hanya untuk wiring
   (i18n, mock index, route, nav); file hasil generator dirombak sesuai struktur di atas.
2. **Referensi + Cabang** (uom, kategori, material, branch, location): tipe, mock, halaman
   Referensi (`ConfigTableEditor`) dan Cabang. Ini dependensi seed lainnya.
3. **`MasterListPage`** generik, lalu pindahkan Customers ke dalamnya (bukti pola jalan).
4. **Supplier, Jasa, Part** (Part terakhir karena merujuk semuanya; minQty per cabang
   sebagai tabel kecil di form; impor CSV untuk Part/Customer/Supplier).
5. **Mesin & Workstation** (validasi cabang Jakarta di mock).
6. **Role & Izin** (`GET /master/permissions` dari daftar statis), **User**, lalu sinkronkan
   `mocks/users.ts` + `demo-accounts.ts` → 13 akun; cek login tiap akun.
7. **Settings**: api + mock + `numbering.ts` + halaman SectionNav; endpoint `next`.
8. Nav: grup "Master Data" (9 item) dan "Pengaturan" (1 item) dengan izin; launchpad ikut.
9. Seed final sesuai kriteria, `pnpm check`, cek UI tiap layar di `pnpm dev` (akun admin +
   satu akun non-admin), update `docs/README.md`, merge.

## Risiko
- `MasterListPage` generik bisa jadi over-engineering → batasi: kolom, form fields
  (render prop), hooks; tidak ada konfigurasi lebih dari itu. Kalau layar butuh beda
  (Role, Referensi, Cabang), tulis halaman sendiri saja.
- Penomoran dipakai dua tempat (UI pratinjau & mock `next`) → fungsi murni ditaruh di
  `packages/utils` agar keduanya impor dari satu sumber tanpa UI mengimpor mock.
