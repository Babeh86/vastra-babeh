# CLAUDE.md

@AGENTS.md

## Alur kerja fitur (wajib)

1. **Selalu mulai dari branch baru** `dev/<nomor>-<nama>` dari `main` terbaru
   (mis. `git checkout main && git pull && git checkout -b dev/002-modul-pemasok`).
   Jangan commit langsung ke `main`.
2. **Rekap di `docs/<nomor>-<nama>/`** — salin `docs/_template/`, nomor 3 digit
   melanjutkan nomor terakhir di `docs/README.md`.
3. **Urutan kerja: konteks → spec → plan → todo → kode.** Spec & plan ditulis
   (dan disetujui pengguna bila ada keraguan) sebelum menulis kode. Centang
   `todo.md` selama implementasi.
4. **Jangan over-engineering.** Bangun yang diminta spec saja, cara paling
   sederhana, pakai komponen/pola yang sudah ada. Dokumen juga singkat.
5. Selesai: `pnpm check` lolos → merge branch ke `main` → update status di
   `docs/README.md`.

## Catatan khusus Claude

- **Jangan pernah menjalankan `docker build` / `docker run` untuk development
  atau verifikasi lokal.** Pengguna butuh kecepatan: verifikasi dengan
  `pnpm check` (typecheck + lint + i18n, ±12 dtk) dan `pnpm dev`. Hook proyek
  menolak perintah Docker; jangan mengakalinya kecuali pengguna eksplisit meminta.
  Docker hanya disentuh bila pengguna secara eksplisit meminta urusan deploy.
- Untuk mengecek UI, jalankan `pnpm dev` (port 5180) dan buka di browser;
  login cepat lewat kartu akun demo. Matikan dev server setelah selesai.
- Modul baru: pakai skill `new-module` (generator `pnpm new:module`) — jangan
  menulis file modul dari nol. Komponen baru/port: skill `new-component`.
- `pnpm test:e2e` hanya saat diminta, sebelum demo, atau setelah port komponen —
  jangan dijalankan rutin; ia sengaja di luar loop development.
- Sebelum membuat komponen baru, cek katalog di AGENTS.md dan halaman
  `/design-system`. Komponen generik masuk `packages/ui` (atau
  `packages/platform-ui` untuk shell/overlay) dengan teks lewat i18n `ui.*`
  (prop `labels` boleh menimpa), lalu tambahkan contohnya di galeri.
