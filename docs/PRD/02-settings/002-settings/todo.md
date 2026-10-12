# Todo — 002 Settings

Status: **Selesai**

- [x] Scaffold `settings` (ditulis manual mengikuti pola `customers`)
- [x] `formatDocNumber()` + `periodKey()` di `packages/utils` — pratinjau UI dan `next` di mock memakai fungsi yang sama
- [x] api/mock settings: company, numbering (21 docType), sales, ppic, engineering, purchase, production, accounting
- [x] Halaman Settings dengan tab per bagian, Simpan per bagian
- [x] `POST /settings/numbering/{docType}/next` menaikkan & reset per periode
- [x] Nav + route; semua teks en + id; `pnpm check` lolos
- [x] Cek UI di `pnpm dev`: admin (penomoran + simpan)
- [x] Update `docs/README.md`, merge `dev/002-settings-revisi` → `main`

## Revisi dari keputusan 007–011 (GitHub epic #19, issues #20–#24) — Selesai
- [x] **Baseline** (#20) — verifikasi 8 bagian tersimpan per bagian; e2e mengunci baseline
- [x] **Izin PPIC overhead pabrik** (#21) — izin `settings.overhead.manage`; PPIC hanya boleh menyimpan `production`, bagian lain 403
- [x] **Audit perubahan setting** (#22) — koleksi `settings-audit` append-only; `GET /settings/_audit`; panel "Riwayat perubahan" (siapa, kapan, lama → baru)
- [x] **Penomoran lengkap** (#23) — token `{PREFIX}` didukung; 21 doc type; pratinjau = next; tanpa duplikat

## Penyimpangan dari spec (disengaja, lebih sederhana)
- Kode izin Settings `settings.config.manage` + `settings.overhead.manage` (tipe `PermissionCode` wajib 3 segmen).
- Audit perubahan mencatat diff field (termasuk objek/array seperti `numbering`, `targets`, `overheadComponents`).
