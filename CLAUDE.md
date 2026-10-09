# CLAUDE.md

@AGENTS.md

## Alur kerja fitur (wajib)

1. **Selalu mulai dari branch baru** `dev/<nomor>-<nama>` dari `main` terbaru
   (mis. `git checkout main && git pull && git checkout -b dev/002-modul-pemasok`).
   Jangan commit langsung ke `main`.
2. **Rekap di `docs/PRD/<NN-modul>/<nomor>-<nama>/`** — salin `docs/_template/`.
   `<NN-modul>` = folder modul yang sudah ada di `docs/PRD/` (01-master-data …
   11-dashboard, sesuai PRD §4.1–4.11); nomor fitur 3 digit melanjutkan nomor
   terakhir di `docs/README.md`. Bila fitur mencakup dua modul, pecah per modul.
   Tiap dokumen diawali `Status: **Draft**` → `Disetujui` (spec disetujui
   pengguna, siap dikerjakan) → `Selesai` (sudah di-merge ke `main`).
3. **Urutan kerja: PRD semua fitur dulu → lalu spec → plan → todo → kode.**
   Fase 1: tulis `prd.md` tiap fitur (hanya PRD) sampai semua fitur punya PRD.
   Fase 2: setelah PRD semua fitur selesai, baru tulis `spec.md`, `plan.md`,
   `todo.md` per fitur dan kerjakan kodenya (spec & plan disetujui pengguna
   sebelum menulis kode). Centang `todo.md` selama implementasi. Jangan menulis
   spec/plan/todo atau kode untuk fitur yang PRD-nya belum disetujui.
4. **Jangan over-engineering.** Bangun yang diminta spec saja, cara paling
   sederhana, pakai komponen/pola yang sudah ada. Dokumen juga singkat.
5. Selesai: `pnpm check` lolos → merge branch ke `main` → ubah `Status:` dokumen
   fitur menjadi `Selesai` dan update tabel di `docs/README.md`.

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
