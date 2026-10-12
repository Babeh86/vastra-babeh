# Spec — 002 Settings

Status: **Selesai** (10 Okt 2026)

Branch: `dev/002-settings-revisi` · Rujukan: [PRD §4.2](../../../PRD.md)

## Tujuan
Semua pengaturan yang dibutuhkan modul 003–011 tersedia, bisa dikelola lewat UI, dan dipakai
lewat endpoint `/settings/*`.

## Cakupan

### Menu "Settings" — 1 halaman dengan SectionNav (P-04)

| Bagian | Isi |
|---|---|
| **Profil perusahaan** | logo (upload gambar), nama, alamat, telp, email, NPWP, bank (nama, no rek, a.n.) |
| **Penomoran** | tabel: docType, pattern, resetPeriod (`none/month/year`), nextSeq, **pratinjau** nomor berikutnya. docType: `quotation, salesOrder, purchaseRequest, purchaseOrder, deliveryNote, salesReturn, workOrder, batch, pickingSlip, storageSlip, stockTransfer, stockOpname, invoice`. Token pattern: `{PREFIX}` `{YYYY}` `{YY}` `{MM}` `{BRANCH}` `{SEQ:n}` |
| **Penjualan** | diskon maks Sales %, diskon maks Sales Manager %, target penjualan per bulan (total + per user sales) |
| **PPIC** | jam kerja/shift, shift/hari, hari kerja/bulan, default scrap %, metode gross (`multiply/yield`), safety stock default, allowance % |
| **Engineering** | default % overhead, admin, depresiasi, safety factor, maintenance |
| **Accounting** | interval reminder (daftar hari: -7, -3, 0, +3…), default termin hari |

- Setiap bagian punya tombol Simpan sendiri; hanya izin `settings.*.write` (Superadmin).
- Endpoint `POST /settings/numbering/{docType}/next` mengembalikan nomor berikutnya
  dan menaikkan `nextSeq` — dipakai modul lain nanti.

## Di luar cakupan
- Data rujukan (part, customer, cabang, user, dll.) — [Master Data](../../01-master-data/002-master-data/spec.md).
- Tema & nama aplikasi per klien tetap lewat `VITE_THEME`, bukan dari halaman ini.

## Endpoint
```
/settings/company  GET · PUT
/settings/numbering  GET · PUT   /settings/numbering/{docType}/next  POST
/settings/sales | ppic | engineering | accounting   GET · PUT
```

## Kriteria selesai
- [x] Menu Settings hanya tampil untuk Superadmin
- [x] Penomoran: ubah pattern → pratinjau berubah; `next` menaikkan urutan & reset per periode
- [x] Semua bagian bisa disimpan sendiri-sendiri
- [x] Semua teks en + id; `pnpm check` lolos

Penyimpangan kecil dari spec dicatat di [todo.md](todo.md).
