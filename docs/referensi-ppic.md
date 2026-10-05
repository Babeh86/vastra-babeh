# Referensi perhitungan PPIC

Catatan rujukan dari pemilik produk (bukan daftar layar). Dipakai saat menulis spec PPIC.
Rilis pertama hanya memakai bagian BOM, Routing, MRP, beban mesin, dan costing dasar;
cutplan/nesting/OEE/takt ditunda.

## Urutan kerja PPIC
Data produk (gambar, spesifikasi) → BOM → Routing → Cutplan/Nesting → MRP → CRP →
Jadwal (MPS + detail) → Monitoring aktual vs rencana.

## BOM
- Multi-level (Level 0 produk jadi → sub-assy → part → material beli/consumable/packaging).
- Atribut item: kode, deskripsi, UoM, qty per induk, tipe make/buy/phantom, scrap/yield,
  lead time & supplier, revisi & tanggal berlaku (ECN/ECO).
- Gross qty: metode kali `Net × (1 + scrap%)` atau metode yield `Net ÷ (1 − scrap%)`.
  Pilih satu, konsisten (Settings).
- Sering terlewat: material pendukung (baut, lem, cat, kemasan), kerf/offcut/setup,
  BOM engineering vs BOM manufacturing, revisi lama harus nonaktif.

## Cutplan (1D) — fase 2
Batang standar 6000 mm, kerf 3 mm. Bandingkan pola berdasarkan total batang, total sisa,
dan sisa yang masih terpakai. Contoh pola `2A + 3B` = 5600 + 15 kerf → yield 93,3%.

## Nesting (2D) — fase 2
`Utilisasi = luas part dalam layout ÷ luas lembar × 100`; `Scrap = 100 − Utilisasi`.
Contoh plat 1219 × 2438 mm (2,972 m²), 3 unit/lembar → utilisasi 90,9%.
Kebutuhan 1.000 unit → 334 lembar + allowance 2% ≈ 341 lembar ≈ 7.955 kg (7,85 kg/m²).
Faktor: arah serat, kerf & jarak part, common-line cutting, multi-job nesting, remnant.

## Routing & waktu standar
Per operasi: proses, mesin/workstation, setup (menit/batch), run (menit/unit), operator.
Waktu standar = (observasi × rating) ÷ (1 − allowance). Contoh 5 mnt × 110% ÷ 0,85 = 6,47.

## Kapasitas mesin
- `Available = jam efektif × hari kerja × mesin × shift` (7 × 22 = 154 jam/bulan).
- `Efektif = Available × OEE`; `OEE = Availability × Performance × Quality` (≈79%).
- `Load (jam) = (qty × run + batch × setup) ÷ 60`; bagi OEE untuk jam alokasi.
- `Load % = beban ÷ kapasitas`; > 100% overload, < 60% kurang terpakai, target 80–85%.
- `Mesin dibutuhkan = total jam beban ÷ (jam tersedia × OEE)`.

## MRP
`Net = Gross − On Hand − Scheduled Receipts + Safety Stock` → explode BOM → offset lead
time (tanggal butuh − lead time = PO paling lambat) → lot sizing (MOQ/kelipatan kemasan).
Contoh: 341 − 40 − 0 + 15 = 316 lembar; lead time 14 hari, mulai 1 Nov → PO ≤ 18 Okt.

## Waktu produksi
- `Lead time = queue + setup + run + wait + move` (queue/wait sering 70–90%).
- `T batch = setup + qty × run`.
- `Takt = waktu tersedia ÷ demand` (9.240 mnt ÷ 1.000 = 9,24 mnt/unit).
- Bottleneck = operasi dengan kapasitas/jam terendah (contoh welding 7,5 unit/jam).

## Costing
- `Biaya/unit = material + TK langsung + overhead`.
- `TK/unit = waktu standar (jam) × tarif/jam` (Rp 6 jt ÷ 154 jam ≈ Rp 39.000/jam).
- `MHR = (depresiasi + maintenance + energi + overhead alokasi) ÷ jam operasi`
  (contoh laser ≈ Rp 300.000/jam).
- Contoh cutting 4 mnt/unit: mesin Rp 20.000 + operator Rp 2.600 ≈ Rp 22.600/unit.
- Pantau: scrap/rework, downtime, setup berlebih, carrying cost WIP/FG, lembur/outsource.

## Praktik terbaik
Akurasi master ≥ 95%; validasi nesting aktual vs rencana bulanan; pakai waktu aktual;
buffer kapasitas 80–85%; gabungkan order sematerial; kelola remnant berkode; BOM
berversi terkendali.
