# Konteks — 002 Master Data

Status: **Draft**

## Latar belakang
Fondasi semua modul di [PRD §4.1](../../../PRD.md). Quotation butuh part/jasa/customer;
PPIC butuh mesin/workstation; Warehouse butuh cabang; semua butuh user & peran.
Pengaturan (penomoran, diskon, dll.) ada di [Settings](../../02-settings/002-settings/spec.md).

## Kondisi sekarang
- `features/customers` = CRUD pelanggan sederhana (pola yang akan disalin), menu
  "Master" sudah ada di `app/navigation.tsx`.
- Akun demo hanya 4 (admin, sales, operator, qc) di `mocks/users.ts` + `core/demo-accounts.ts`;
  izin berformat `domain.object.action`, admin `*`.
- Generator `pnpm new:module` membuat api/queries/schema/page/mock/locale/route/menu.
- Komponen siap pakai: PageShell, DataTable, FormModal, ConfigTableEditor, ImportWizard,
  ExportDialog, TextField/SelectField/CurrencyField/SwitchField.

## Batasan
- Tanpa backend; data di mock (localStorage), seed faker `id_ID` deterministik.
- Jangan membangun RBAC editor yang rumit: peran = daftar izin yang bisa dicentang.
- Belum ada modul lain, jadi "in use" (part dipakai quotation, dsb.) belum bisa dicek;
  cukup siapkan kode error 409 di kontrak.
