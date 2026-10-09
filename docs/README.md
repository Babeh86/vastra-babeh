# docs — rekap fitur

Dokumen induk: [PRD.md](PRD.md) (visi, peran, modul, alur, urutan rilis) dan
[referensi-ppic.md](referensi-ppic.md). Setiap fitur yang dikembangkan direkap di sini,
satu folder per fitur, bernomor urut mengikuti urutan rilis di PRD.

```
docs/
  PRD.md
  referensi-ppic.md
  001-alur-docs/
  002-<nama-fitur>/
    konteks.md   kenapa fitur ini ada, kondisi sekarang, batasan
    spec.md      apa yang dibangun + kriteria selesai
    plan.md      bagaimana membangunnya (file yang disentuh, langkah)
    todo.md      checklist kerja, dicentang selama implementasi
```

## Aturan

- Nomor 3 digit, lanjut dari nomor terakhir (`002`, `003`, …). Nama folder kebab-case.
- Salin isi `_template/` untuk fitur baru.
- Urutan kerja: **konteks → spec → plan → todo → kode**. Jangan mulai kode sebelum spec & plan ada.
- Branch mengikuti folder: `dev/<nomor>-<nama>` (mis. `dev/002-modul-pemasok`), di-merge ke `main` setelah `pnpm check` lolos.
- Singkat saja. Tulis secukupnya untuk fitur itu — jangan over-engineering, baik di dokumen maupun di kode.

## Daftar fitur

| No | Fitur | Status |
|---|---|---|
| 001 | [Alur dokumentasi fitur](001-alur-docs/spec.md) | draft |
| 002 | [Master Data](PRD/01-master-data/002-master-data/spec.md) | draft |
| 002 | [Settings](PRD/02-settings/002-settings/spec.md) | draft |
| 003 | [Inventory](PRD/03-inventory/003-inventory/spec.md) | draft |
| 003 | [Warehouse](PRD/04-warehouse/003-warehouse/spec.md) | draft |
| 004 | [Sales: Quotation](PRD/05-sales/004-sales-quotation/spec.md) | draft |
| 005 | [Sales: SO, Deliveries, Return](PRD/05-sales/005-sales-order/spec.md) | draft |
| 006 | [Engineering](PRD/06-engineering/006-engineering/spec.md) | draft |
