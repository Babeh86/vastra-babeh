# CLAUDE.md

@AGENTS.md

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
