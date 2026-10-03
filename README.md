# Prototype Boilerplate

Prototipe UI untuk presentasi/quotation **tanpa backend** — request HTTP
sungguhan dijawab mock server (MSW) di browser dengan kontrak API yang sama
seperti backend nyata.

```bash
pnpm install
pnpm dev     # http://localhost:5180 — login: admin@demo.id / demo123
```

- Galeri semua komponen: `/design-system` (menu **Pengembang → Galeri komponen**).
- Panduan lengkap (struktur, aturan, menambah modul, tema, deploy): **[AGENTS.md](AGENTS.md)**.
- Development lokal cukup `pnpm dev`. `Dockerfile` hanya untuk deploy.
- Modul baru: `pnpm new:module suppliers --id "Pemasok" --en "Suppliers"`.
- Sebelum menyerahkan: `pnpm check` (±12 dtk). Sebelum demo: `pnpm test:e2e`.
