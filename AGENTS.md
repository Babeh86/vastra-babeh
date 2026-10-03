# AGENTS.md — Prototype Boilerplate

Panduan untuk AI agent dan engineer. Baca sebelum mengubah apa pun.

## Untuk apa repo ini

Prototipe UI yang **terasa seperti aplikasi jadi** untuk presentasi ke calon
klien dan pengajuan quotation — **tanpa backend**. Semua request tetap lewat
HTTP sungguhan (`fetch('/api/v1/...')`) dan dijawab oleh mock server (MSW) di
browser, dengan kontrak API yang sama seperti backend nyata. Saat proyek jalan,
mock dimatikan dan UI tidak perlu ditulis ulang.

Prioritas: **kecepatan membuat layar** > kesempurnaan. Tapi kontrak API dan
aturan impor di bawah tidak boleh dilanggar — itu yang membuat prototipe bisa
dilanjutkan jadi produk.

## Development lokal — cepat, tanpa Docker

```bash
pnpm install
pnpm dev          # http://localhost:5180 — login: admin@demo.id / demo123
```

- **Jangan build/jalankan Docker saat development lokal.** `Dockerfile` hanya
  untuk deploy. Untuk mengecek perubahan cukup `pnpm dev` (hot reload).
- Tidak perlu backend, database, atau service lain. Data contoh ada di browser
  (localStorage) dan bisa di-reset dari layar login ("Reset data demo").

### Perintah — mana yang cepat, mana yang manual

| Perintah | Kapan | Durasi |
|---|---|---|
| `pnpm dev` | selalu saat development (hot reload) | — |
| `pnpm new:module <nama> --id "…" --en "…" [--icon X]` | modul baru (lihat skill `new-module`) | detik |
| `pnpm check` | **gerbang wajib** sebelum menyerahkan pekerjaan: typecheck + lint + i18n | ±12 dtk |
| `pnpm check:i18n` | cek kunci terjemahan saja | <1 dtk |
| `pnpm test:e2e` | **manual saja**: setelah memasukkan komponen dari repo lain, sebelum demo, sebelum deploy | ±45 dtk |
| `pnpm build` | hanya jika menyentuh config build / dependensi | ±10 dtk |

Tidak ada yang berjalan otomatis di jalur dev. Satu-satunya hook
(`.claude/hooks/block-docker.mjs`) menolak perintah Docker build/run — instan.

Kalau mengubah `packages/config/src/**` (preset ESLint/TS), jalankan
`pnpm --filter @ozwals/config build` — paket itu dikonsumsi dari `dist/`.

### Setup agent (Claude Code & OpenCode)

| Hal | Claude Code | OpenCode |
|---|---|---|
| Instruksi | `CLAUDE.md` → mengimpor `AGENTS.md` | `AGENTS.md` (dibaca otomatis) |
| Skill | `.claude/skills/` | `.claude/skills/` (OpenCode membaca lokasi ini) |
| Guard Docker | `.claude/hooks/block-docker.mjs` (PreToolUse) | `.opencode/plugins/guards.js` (`tool.execute.before`) |
| Izin perintah | `.claude/settings.json` | `opencode.json` |

Aturan guard ditulis **sekali** di `scripts/agent/guards.mjs` dan dipakai keduanya.
Skill juga satu sumber: jangan menyalinnya ke `.opencode/skills/` — nama skill harus
unik di semua lokasi, duplikat membuat OpenCode bingung.

### Skill proyek (`.claude/skills/`)

- `new-module` — modul/menu/layar baru lewat generator, lalu kustomisasi.
- `new-component` — komponen baru / port dari repo lain ke `packages/`.
- `demo-prep` — siapkan demo untuk klien (nama, tema, data, akun, walkthrough).
- `quote-scope` — dokumen scope + estimasi untuk quotation, dibaca dari kode.

## Struktur

```
apps/prototype/src/
  app/          providers, AppShell layout, navigation.tsx (menu), router.tsx (lazy routes)
  core/         config (env), api.ts (ApiClient + getPage), i18n, demo reset, demo-accounts
  features/<modul>/
    <modul>.api.ts       KONTRAK + client: tipe Raw/mapped, daftar endpoint di komentar atas
    <modul>.queries.ts   TanStack Query hooks + query keys
    <modul>.schema.ts    zod schema form (bila ada form)
    pages/<Modul>Page.tsx
  mocks/        <modul>.mock.ts (seed faker + handler), users.ts, index.ts (registrasi)
  pages/        Login, Home
packages/
  types/        KONTRAK: envelope {data, meta} / {error}, ListQuery, Decimal
  api-client/   ApiClient (401 → refresh → retry), getEnvelope() untuk meta.pagination
  auth/         AuthProvider, ProtectedRoute, useHasPermission
  mock-server/  MSW: ok/created/fail/invalid/conflict, createCollection, requireAuth, resetDemo
  ui/           komponen (lihat katalog di bawah)
  platform-ui/  shell (AppShell, sidebar, launchpad) + overlay (FormModal, ConfirmDialog, state)
  design-tokens/ token CSS + preset tema (themes.css)
  utils/ i18n/ icons/ module-sdk/ config/
```

## Aturan yang wajib

1. **UI tidak boleh mengimpor mock.** `features/`, `pages/`, `app/` dilarang
   import `mocks/` atau `@ozwals/mock-server` (ditegakkan ESLint). UI hanya
   memanggil `<modul>.api.ts`.
2. **Kontrak envelope** (`@ozwals/types`):
   - sukses `{ data, meta: { requestId, pagination? } }`
   - error `{ error: { code, message, fieldErrors?, requestId, status } }`
   - field camelCase; list: `page` (mulai 1), `pageSize`, `sort=field:asc,field2:desc`, filter sebagai query biasa.
   Mock wajib menjawab lewat helper `ok/created/noContent/fail/invalid/conflict/notFound`.
3. **Uang & kuantitas = string desimal** (`Decimal`), bukan `number`.
   `toDecimal` hanya dipanggil di mapper `<modul>.api.ts`. Tampilkan dengan `<Money>`.
4. **Validasi & aturan bisnis di "server" (handler mock)**, bukan cuma di UI:
   422 + `fieldErrors` ditempel ke field form (`form.setError`), 409 untuk konflik.
5. **Izin**: kode `{domain}.{object}.{action}`. Handler memanggil
   `requireAuth(request, "sales.customer.write")`; UI memakai `useHasPermission`
   hanya untuk menyembunyikan tombol — penolakan tetap dari server.
6. **Tiap `*Page.tsx` diawali anotasi floorplan** (ESLint):
   `@floorplan P-xx` + `@reference /design/floorplans/<slug>`.
   P-01 overview · P-02 list-report · P-03 worklist · P-04 object-page · P-05 wizard ·
   P-06 analytical-report · P-07 terminal · P-08 initial-page · P-09 scheduler · P-10 calendar.
7. **Halaman di-lazy-load** di `app/router.tsx` (`page(() => import(...), "NamaPage")`).
8. **Pakai komponen paket**, jangan membuat salinan di `src/components/`.
   Ikon hanya dari `@phosphor-icons/react`. Warna hanya token semantik
   (`bg-surface`, `text-muted-foreground`, `bg-primary`, …) — jangan hardcode hex.
9. **Semua teks UI lewat i18n (en + id), tanpa literal.** ESLint
   (`i18next/no-literal-string`) menolak teks literal di JSX app.
   - Teks app: `apps/prototype/src/locales/{en,id}/<ns>.json` — namespace `app`
     (menu, beranda, login), `customers`, `mfg`, `gallery`. Modul baru = namespace
     baru, daftarkan di `core/i18n.ts`. Tulis **kedua** bahasa sekaligus.
   - Teks komponen `packages/`: `useTranslation("common")` dengan kunci `ui.*` di
     `common.json`; prop `labels` tetap bisa menimpa.
   - Label menu = kunci (`app:nav.*`); sidebar menerjemahkan sendiri.
   - Pesan validasi zod = kunci (`"customers:errors.required"`); `FieldMessage`
     yang menerjemahkan.
   - Enum dari server (status, prioritas) ditampilkan lewat `t("status.<id>")`.
   - Tanggal/angka: jangan hardcode `"id-ID"` — pakai `useFormatterConfig()` /
     `getFormatterConfig().locale` (mengikuti bahasa aktif).
   - Pesan error "server" (mocks) dua bahasa lewat `say(request)` dari
     `@ozwals/mock-server`, mengikuti header `Accept-Language` yang dikirim client.
   - Data master (nama produk, pelanggan, isi work instruction) TIDAK diterjemahkan.

## Menambah modul (contoh lengkap: `features/customers`)

0. `locales/{en,id}/<modul>.json` + daftarkan namespace di `core/i18n.ts`.
1. `features/<modul>/<modul>.api.ts` — tulis daftar endpoint di komentar atas
   (ini juga bahan lampiran quotation), tipe `Raw*` + mapper, fungsi API.
2. `<modul>.queries.ts`, `<modul>.schema.ts`, `pages/<Modul>Page.tsx` — salin pola customers.
3. `mocks/<modul>.mock.ts` — `createCollection(nama, seed, { searchFields })`,
   seed faker `id_ID` dengan `faker.seed(n)` (data sama tiap reset), handler
   list/get/create/update/delete. Daftarkan di `mocks/index.ts`.
4. Menu di `app/navigation.tsx` (+ ikon di map `icons`), route di `app/router.tsx`.
   Beranda (launchpad) otomatis ikut.
5. Kalau ada komponen baru di `packages/`, tambahkan contohnya di
   `features/design-system/pages/DesignSystemPage.tsx`.

## Katalog komponen (lihat langsung di `/design-system`)

- **Dasar**: Button, Input, Select, Textarea, Switch, Checkbox, Dialog, Sheet, Popover, Tooltip, DropdownMenu, Avatar, Badge, Card, Skeleton, Toaster (sonner)
- **Form** (react-hook-form): TextField, TextareaField, NumberField, DecimalField, CurrencyField, PercentField, SelectField, SearchableSelect, DateField, DatePicker, DateTimePicker, SwitchField, AttachmentField, MonthPicker, RichTextEditor, FormBuilder + FormPreview, FormSection, FormActions
- **Sel/angka**: Money, Qty, Percent, Delta, Status, StatusBadge, Code, DateValue, RecordLink, RowActions, UserCell, Tags, ProgressCell
- **Data**: DataTable (seleksi, bulk action, kolom tersembunyi), ListFilterBar, AnalyticalTable, TreeTable, GridTable, SortableTable, RecordList, CalendarView, Scheduler, ExportDialog, ImportWizard, ConfigTableEditor, ReconciliationTable, **TreeChart** (org chart), **MatrixGrid** (absensi/jadwal/okupansi)
- **Layout**: PageShell (list/detail + kartu KPI + pencarian), PageLayout, PageHeader, RailPanel, PrintSheet
- **Dokumen ERP**: ObjectHeader, Section, SectionNav, FieldGroup, LineItemsGrid, TotalsPanel, WorkflowStepper, ActivityTrail, ApprovalPanel, RelatedRecords, RevisionCompare, BreakdownPopover
- **Display/KPI**: StatCard, Sparkline, Surface, Panel, QuickView, **Gauge**, **TargetChart**, **DateTile**, Chart (recharts)
- **Chat**: MessageScroller, Message, MessageAvatar/Header/Content/Footer, Bubble, BubbleContent, BubbleReactions
- **Media/input khusus**: CameraCapture, SignaturePad, ScanInput, Keypad, PeriodPresets
- **Manufaktur** (`packages/ui/src/manufacturing`, dipakai nyata di `features/manufacturing`):
  KanbanBoard, RoutingFlow, MachineStatusTile/Grid, Wallboard (andon/TV), ProductLabel + Barcode + QrCode,
  BomTree (exploded BOM + ketersediaan), KittingList (scan-to-pick), WorkInstructionRunner (langkah + scan/ukur/foto → as-built / batch record),
  MeasurementInput (toleransi OK/NG), DrawingViewer (revisi gambar teknik), OperationTimer,
  ControlChart (SPC), ParetoChart, Fishbone (Ishikawa / 6M, akar masalah), OeeBreakdown, StateTimeline (downtime), CapacityLoadChart, LineRateBoard (takt),
  RecipeEditor, ExpiryBadge, YieldBalance, LotGenealogy (traceability maju/mundur)
- **Shell & overlay** (`@ozwals/platform-ui`): AppShell, LaunchpadShortcuts/LaunchpadButton/LaunchpadDialog, CommandMenu, FormModal, ConfirmDialog, DetailModal, SidePeek, ValueHelp, MessageStrip, EmptyState, ErrorState, LoadingState, ForbiddenState, Wizard

## Modul contoh

- `features/customers` — CRUD sederhana (pola dasar untuk disalin).
- `features/manufacturing` — pabrik conveyor end-to-end: Work order (Kanban → detail: routing, BOM,
  kitting, gambar teknik, as-built via work instruction, label FG) · Terminal operator · Lantai produksi ·
  Andon · Quality (SPC, Pareto, inspeksi, NCR) · Batch & lot. Aturan produksi ditegakkan di
  `mocks/mfg.mock.ts` (status maju satu tahap, kitting lengkap sebelum produksi, qty & alasan reject).
- Akun demo: `admin@` (semua), `sales@`, `operator@` (terminal/kitting), `qc@` (inspeksi) — sandi `demo123`.

## Tema per klien

`apps/prototype/.env`:

```
VITE_APP_NAME=Nama Klien
VITE_THEME=sky | navy | emerald | graphite
```

Preset ada di `packages/design-tokens/src/css/themes.css` — hanya mengganti
skala `--brand-*` (dan font untuk navy). Tambah preset baru di file yang sama.

## Deploy

```bash
docker build -t prototype --build-arg VITE_APP_NAME="Nama Klien" --build-arg VITE_THEME=navy .
docker run -p 8080:80 prototype
```

Image = build statis + nginx (SPA fallback, `/healthz`). `VITE_*` ditanam saat
build. Mode mock ikut jalan di produksi, jadi link demo bisa langsung dibagikan.
Alternatif tanpa Docker: `pnpm build` lalu upload `apps/prototype/dist` ke
hosting statis (Vercel/Netlify) dengan SPA rewrite ke `index.html`.

## Proyek turunan (dibuat dari template ini)

Proyek klien dibuat dengan **"Use this template"** di GitHub (contoh: `oozwals/prototype-manufactur`).
Perbaikan dan komponen baru tetap masuk ke `prototype-boilerplate` dulu, lalu ditarik ke
proyek turunan:

```bash
pnpm template:sync                 # fetch + merge template/main
pnpm install && pnpm check && git push
```

Pertama kali pada salinan template yang baru: tombol template membuat riwayat baru tanpa
hubungan ke boilerplate, jadi sambungkan sekali dengan commit asalnya (isi harus identik):
`pnpm template:sync --link <commit-boilerplate>`. Setelah itu update cukup `pnpm template:sync`.

Perubahan khusus klien sebaiknya di `features/`, `mocks/`, `locales/` dan `.env`; perbaikan
umum (komponen, packages) dikerjakan di boilerplate supaya semua proyek turunan ikut.

## Pindah ke backend sungguhan

`VITE_USE_MOCK=false` dan arahkan `/api` ke backend (proxy di
`apps/prototype/vite.config.ts` untuk dev, blok `location /api/` di
`docker/nginx.conf` untuk deploy). Hapus `apps/prototype/src/mocks/`.
`features/` tidak berubah selama backend mengikuti kontrak di atas.
