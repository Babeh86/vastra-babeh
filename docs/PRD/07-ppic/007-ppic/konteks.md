# Konteks — 007 PPIC

Status: **Draft**

## Latar belakang
PPIC ([PRD §4.7](../../../PRD.md)) menerjemahkan pesanan menjadi rencana produksi: BOM (kebutuhan
material), Routing (urutan proses & mesin), MRP (kebutuhan beli), jadwal, dan Work Order yang
dieksekusi Production. Rujukan rumus lengkap: [referensi-ppic.md](../../../referensi-ppic.md).

## Kondisi sekarang (setelah 006)
- **Masuk ke PPIC**: SO jalur Engineering yang dikonfirmasi berstatus **"Di PPIC"** (`in_ppic`,
  005) — itulah antrean Order Request. SO menyimpan item (nama, qty) + PO customer.
- Buku stok `post()` (003) sudah mendukung `PROD_ISSUE` (bon pengambilan → stok keluar) dan
  saldo per cabang; harga Inventory per part ada.
- Master: part (harga, lead time, supplier, min qty per cabang, scrap? belum), mesin & workstation
  (jam/hari, hari/bulan, OEE%, tarif/jam — Jakarta), Settings PPIC (jam/shift, hari kerja/bulan,
  scrap default, metode gross multiply/yield, safety stock, allowance%).
- Penomoran siap: `purchaseRequest`, `workOrder`, `pickingSlip`, `batch`. Izin
  `ppic.{order,bom,routing,mrp,schedule,workorder,control}.{read,write}`. Akun `ppic@` (Jakarta).
- Komponen siap: `BomTree`, `RoutingFlow`, `Scheduler` (Gantt), `CapacityLoadChart`,
  `StateTimeline`, `ActivityTrail`, `computeEstimate`/Decimal utils, `PrintPreview`.

## Batasan
- PPIC & Production hanya di Jakarta (pabrik).
- Purchasing (009) & Production (008) belum ada: Purchase Request yang dibuat PPIC disimpan sebagai
  data (dikonsumsi 009); Work Order dibuat & dilacak PPIC, eksekusi detail di 008. Bon pengambilan
  memakai `post()` yang sudah ada.
- Produk engineering bersifat custom → BOM & routing dibangun **per order** (bukan master produk
  yang dapat dipakai ulang). Library BOM = fase 2.
- Analitik berat (cutplan/nesting, OEE, CRP penuh, line balancing) = fase 2 (PRD).
