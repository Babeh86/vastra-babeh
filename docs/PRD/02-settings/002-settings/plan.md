# Plan — 002 Settings

Status: **Selesai**

Branch: `dev/002-settings-revisi`

## Pendekatan
Feature `settings` terpisah dari `master` karena izinnya berbeda. Satu halaman dengan
SectionNav; tiap bagian punya form + endpoint sendiri. Fungsi format nomor dokumen murni
dipakai dua tempat (pratinjau UI & mock `next`).

## File yang disentuh

```
apps/prototype/src/
  features/settings/
    settings.api.ts  settings.queries.ts  settings.schema.ts
    numbering.ts                 formatNumber(pattern, seq, date, branch) — murni, dipakai pratinjau
    pages/SettingsPage.tsx       SectionNav: company, numbering, sales, ppic, engineering, accounting
  mocks/settings.mock.ts         + numbering next
  locales/{en,id}/settings.json
  core/i18n.ts  app/navigation.tsx  app/router.tsx
packages/mock-server/src/        tambah util `nextDocNumber()` bila perlu dipakai lintas mock
```

## Langkah
1. **Scaffold**: `pnpm new:module settings --id "Pengaturan" --en "Settings"` hanya untuk
   wiring; file hasil generator dirombak.
2. `numbering.ts` (format + periode reset).
3. api + mock + halaman SectionNav per bagian; endpoint `next`.
4. Nav: grup "Pengaturan" (1 item) hanya untuk Superadmin.
5. `pnpm check`, cek UI (ubah pattern → pratinjau, simpan per bagian), update docs, merge.

## Risiko
- Penomoran dipakai dua tempat (UI pratinjau & mock `next`) → fungsi murni ditaruh di
  `packages/utils` agar keduanya impor dari satu sumber tanpa UI mengimpor mock.
