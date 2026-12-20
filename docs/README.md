# docs — rekap fitur

Dokumen induk: [PRD.md](PRD.md) (visi, peran, modul, alur, urutan rilis) dan
[referensi-ppic.md](referensi-ppic.md). Setiap fitur yang dikembangkan direkap di sini,
satu folder per fitur di dalam folder modulnya. **Nomor fitur = nomor rilis/branch**, bukan
nomor unik fitur: satu nomor bisa dipakai beberapa fitur yang dirilis bersama di branch yang sama
(mis. `002` untuk Master Data + Settings, `003` untuk Inventory + Warehouse).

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

- **Nomor rilis** 3 digit = nomor branch `dev/NNN-<nama>`. Nomor berikutnya = tertinggi + 1. Beberapa fitur boleh memakai nomor yang sama bila dirilis bersama — tiap fitur tetap punya folder sendiri di folder modulnya. Nama folder kebab-case `NNN-<nama-fitur>` di dalam `docs/PRD/<NN>-<modul>/`. Nomor tidak dipakai ulang setelah dipakai.
- Salin isi `_template/` untuk fitur baru.
- `Status:` di tiap dokumen: **Draft** (sedang ditulis) → **Disetujui** (spec disetujui, siap dikerjakan) → **Selesai** (sudah di-merge ke `main`).
- Urutan kerja: **fase 1** tulis `prd.md` semua fitur; **fase 2** (setelah semua PRD selesai) `spec → plan → todo → kode` per fitur. Jangan mulai spec/plan/kode sebelum PRD fitur itu disetujui.
- Branch mengikuti nomor rilis: `dev/<nomor>-<nama>` (mis. `dev/002-modul-pemasok`); satu branch memuat semua fitur bernomor sama, di-merge ke `main` setelah `pnpm check` lolos.
- Singkat saja. Tulis secukupnya untuk fitur itu — jangan over-engineering, baik di dokumen maupun di kode.

## Daftar fitur

| No | Fitur | Status |
|---|---|---|
| 001 | [Alur dokumentasi fitur](001-alur-docs/spec.md) | selesai |
| 002 | [Master Data](PRD/01-master-data/002-master-data/prd.md) | **selesai** (revisi 007–011 terpasang) |
| 002 | [Settings](PRD/02-settings/002-settings/prd.md) | **selesai** (revisi 007–011 terpasang) |
| 003 | [Inventory](PRD/03-inventory/003-inventory/prd.md) | **selesai** (revisi 007–011 terpasang) |
| 003 | [Warehouse](PRD/04-warehouse/003-warehouse/prd.md) | **selesai** + retur reject ke vendor |
| 004 | [Sales: Quotation](PRD/05-sales/004-sales-quotation/prd.md) | dibangun; PRD disetujui; **revisi kode dijadwalkan** |
| 005 | [Sales: SO, Deliveries, Return](PRD/05-sales/005-sales-order/prd.md) | dibangun; PRD disetujui; **revisi kode dijadwalkan** |
| 006 | [Engineering](PRD/06-engineering/006-engineering/prd.md) | dibangun; PRD disetujui; **revisi kode dijadwalkan** |
| 007 | [PPIC](PRD/07-ppic/007-ppic/prd.md) | **Rilis 1-4 selesai**: BOM & routing, MRP/ATP, jadwal & kalender, bon pengambilan |
| 008 | [Production](PRD/08-production/008-production/prd.md) | PRD disetujui; belum spec/plan |
| 009 | [Purchase](PRD/09-purchase/009-purchase/prd.md) | **terminal penawaran vendor selesai** |
| 010 | [Accounting](PRD/10-accounting/010-accounting/prd.md) | PRD disetujui; belum spec/plan |
| 011 | [Dashboard, Notifikasi & Audit](PRD/11-dashboard/011-dashboard/prd.md) | PRD disetujui; belum spec/plan |
| 012 | [Penerimaan Barang (Gudang)](PRD/04-warehouse/012-penerimaan-gudang/prd.md) | **selesai** |
| 012 | [Persetujuan Penerimaan (Purchasing)](PRD/09-purchase/012-persetujuan-penerimaan/prd.md) | **selesai** |
| 012 | [AP: Menunggu Invoice → Posted](PRD/10-accounting/012-ap-invoice/prd.md) | **selesai** |
| 013 | [Tugas Gudang (revisi Warehouse)](PRD/04-warehouse/013-tugas-gudang/spec.md) | **selesai** |

### Rencana revisi & lanjutan

- **Lanjutan fase 2**: tulis `spec → plan → todo → kode` untuk 007–011, mulai dari **007 PPIC**
  (PRD sudah disetujui). Nomor rilis 007–011 mengikuti PRD §7.
- **Revisi kode 002–006**: daftar perubahan per fitur + dikerjakan bersama fitur mana ada di
  [PRD.md §7](PRD.md). 002 (Master Data), 002 (Settings) & 003 (Inventory + Warehouse) **sudah
  selesai**; tersisa **004 (Quotation), 005 (SO/Deliveries/Return), 006 (Engineering)** — dikerjakan
  bersama 007–011.
