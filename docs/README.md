# docs — rekap fitur

Dokumen induk: [PRD.md](PRD.md) (visi, peran, modul, alur, urutan rilis) dan
[referensi-ppic.md](referensi-ppic.md). Setiap fitur yang dikembangkan direkap di sini,
satu folder per fitur di dalam folder modulnya, bernomor urut mengikuti urutan rilis di PRD.

```
docs/
  PRD.md                 dokumen induk
  referensi-ppic.md
  PRD/
    01-master-data/ … 11-dashboard/      satu folder per modul (PRD §4.1–4.11)
      NNN-<nama-fitur>/
        prd.md       kebutuhan fitur: tujuan, peran, alur, aturan bisnis (ditulis dulu)
        konteks.md   kenapa fitur ini ada, kondisi sekarang, batasan
        spec.md      apa yang dibangun + kriteria selesai
        plan.md      bagaimana membangunnya (file yang disentuh, langkah)
        todo.md      checklist kerja, dicentang selama implementasi
  _template/             salinan awal untuk fitur baru
```

## Aturan

- Nomor 3 digit, lanjut dari nomor terakhir. Nama folder kebab-case. Folder fitur ditaruh di folder modulnya di `docs/PRD/`.
- Salin isi `_template/` untuk fitur baru.
- `Status:` di tiap dokumen: **Draft** (sedang ditulis) → **Disetujui** (spec disetujui, siap dikerjakan) → **Selesai** (sudah di-merge ke `main`).
- Urutan kerja: **fase 1** tulis `prd.md` semua fitur; **fase 2** (setelah semua PRD selesai) `spec → plan → todo → kode` per fitur. Jangan mulai spec/plan/kode sebelum PRD fitur itu disetujui.
- Branch mengikuti folder: `dev/<nomor>-<nama>` (mis. `dev/002-modul-pemasok`), di-merge ke `main` setelah `pnpm check` lolos.
- Singkat saja. Tulis secukupnya untuk fitur itu — jangan over-engineering, baik di dokumen maupun di kode.

## Daftar fitur

| No | Fitur | Status |
|---|---|---|
| 001 | [Alur dokumentasi fitur](001-alur-docs/spec.md) | draft |
| 002 | [Master Data](PRD/01-master-data/002-master-data/prd.md) | dibangun; PRD disetujui (perlu perubahan dari 007–011) |
| 002 | [Settings](PRD/02-settings/002-settings/prd.md) | dibangun; PRD disetujui (perlu perubahan dari 007–011) |
| 003 | [Inventory](PRD/03-inventory/003-inventory/prd.md) | dibangun; PRD disetujui (perlu perubahan dari 007–011) |
| 003 | [Warehouse](PRD/04-warehouse/003-warehouse/prd.md) | dibangun; PRD disetujui (perlu perubahan dari 007–011) |
| 004 | [Sales: Quotation](PRD/05-sales/004-sales-quotation/prd.md) | dibangun; PRD disetujui (perlu perubahan dari 007–011) |
| 005 | [Sales: SO, Deliveries, Return](PRD/05-sales/005-sales-order/prd.md) | dibangun; PRD disetujui (perlu perubahan dari 007–011) |
| 006 | [Engineering](PRD/06-engineering/006-engineering/prd.md) | dibangun; PRD disetujui (perlu perubahan dari 007–011) |
| 007 | [PPIC](PRD/07-ppic/007-ppic/prd.md) | PRD disetujui |
| 008 | [Production](PRD/08-production/008-production/prd.md) | PRD disetujui |
| 009 | [Purchase](PRD/09-purchase/009-purchase/prd.md) | PRD disetujui |
| 010 | [Accounting](PRD/10-accounting/010-accounting/prd.md) | PRD disetujui |
| 011 | [Dashboard, Notifikasi & Audit](PRD/11-dashboard/011-dashboard/prd.md) | PRD disetujui |
