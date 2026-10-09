# Todo — 002 Settings

Status: **Draft**

- [x] Scaffold `settings` (ditulis manual mengikuti pola `customers`)
- [x] `formatDocNumber()` + `periodKey()` di `packages/utils` — pratinjau UI dan `next` di mock memakai fungsi yang sama
- [x] api/mock settings: company, numbering (13 docType), sales, ppic, engineering, accounting
- [x] Halaman Settings dengan tab per bagian, Simpan per bagian, hanya `settings.config.manage`
- [x] `POST /settings/numbering/{docType}/next` menaikkan & reset per periode
- [x] Nav + route; semua teks en + id; `pnpm check` lolos
- [x] Cek UI di `pnpm dev`: admin (penomoran + simpan)
- [x] Update `docs/README.md`, merge `dev/002-master-data` → `main`

## Penyimpangan dari spec (disengaja, lebih sederhana)
- Kode izin Settings `settings.config.manage` (tipe `PermissionCode` wajib 3 segmen).
