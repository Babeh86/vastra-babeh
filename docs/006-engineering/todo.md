# Todo — 006 Engineering

## Inti & migrasi
- [ ] `computeEstimate()` di `packages/utils` (direct, indirect %, HPP, HPP/unit)
- [ ] `PriceRequestStatus` baru + tipe `estimate` rincian HPP di `mocks/sales/core.ts` (hapus unitPrice/leadTime)
- [ ] Migrasi seed 004/005: estimate rincian + status requested/on_process/waiting_approval/estimated/quoted
- [ ] Proceed-to-Quotation: item harga 0, deliveryTime/minOrder kosong, bawa hpp; `normalizeLines` terima harga item dari client

## Mock
- [ ] `estimates.mock.ts`: list/summary/detail, PUT (hitung+simpan), submit, approve, reject, analyze
- [ ] Analisa gambar: saran material deterministik dari master

## UI
- [ ] Editor quotation (004): baris item harga editable Sales + catatan HPP/unit
- [ ] `engineering.api.ts` + daftar estimasi (tab status, KPI, Permintaan baru)
- [ ] Editor estimasi: material (stok warning) / labor / consumable + indirect %, upload gambar, Analisa gambar, totals HPP
- [ ] Submit → Waiting Approval; Manager approve → Estimated, reject (alasan) → On Process; mode baca

## Penutup
- [ ] Nav grup "Engineering" + route + i18n en/id
- [ ] `pnpm check` lolos
- [ ] Cek: engineering, engmgr, sales (Proceed + isi harga)
- [ ] Update `docs/README.md`, merge `dev/006-engineering` → `main`
