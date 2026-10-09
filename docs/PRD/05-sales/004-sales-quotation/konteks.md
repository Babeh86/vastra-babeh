# Konteks — 004 Sales: Quotation

Status: **Draft**

## Latar belakang
Quotation adalah layar yang paling sering didemokan dan pintu masuk dua jalur bisnis di
[PRD §4.5](../../../PRD.md): jalur **Customer** (jual part dari stok + jasa) dan jalur **Engineering**
(pekerjaan custom yang harganya diestimasi Engineering lebih dulu).

## Kondisi sekarang (setelah 003)
- Master: part (harga jual, harga Inventory), jasa, customer (email untuk `mailto:`), user sales.
- Settings: penomoran `quotation`, batas diskon Sales 5% / Sales Manager 15%, profil perusahaan.
- Stok per cabang tersedia lewat `GET /inventory/stock` → bisa menentukan "Ready {cabang}" / "Indent".
- Kop surat + pratinjau cetak siap pakai (`features/settings/components/DocumentPrint.tsx`).
- Komponen dokumen tersedia: `LineItemsGrid` (mode edit), `TotalsPanel`, `ObjectHeader`,
  `ActivityTrail`, `WorkflowStepper`, `RevisionCompare`.
- Izin sudah dikatalogkan: `sales.quotation.read|write|approve`.

## Batasan
- Modul Engineering (006) dan Sales Order (005) belum ada. Quotation menyiapkan kontraknya:
  permintaan estimasi disimpan sebagai **Price Request** yang nanti dikerjakan Engineering, dan
  quotation yang di-close (Won + PO customer) nanti otomatis menjadi SO.
- Kirim email = `mailto:` + PDF dari pratinjau cetak (PRD §2), bukan email sungguhan.
