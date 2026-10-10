# Spec — 002 Master Data

Status: **Selesai** (10 Okt 2026)

Branch: `dev/002-master-data` · Rujukan: [PRD §3, §4.1](../../../PRD.md)

## Tujuan
Semua data rujukan yang dibutuhkan modul 003–011 tersedia, bisa dikelola lewat UI, dan dipakai
lewat endpoint `/master/*`.

## Cakupan

### A. Menu "Master Data" — 8 layar (P-02 list + FormModal)

| Layar | Field utama | Aturan server |
|---|---|---|
| **Part** | code, name, categoryId, uomId, materialId, lastBuyPrice, avgPrice, sellPrice, leadTimeDays, mainSupplierId, imageUrl, minQty per cabang `{branchId: qty}`, status | code unik (409); harga ≥ 0; sellPrice boleh kosong |
| **Jasa** | code, name, uomId, price, status | code unik |
| **Customer** | code, name, npwp, address, city, phone, email, contactName, paymentTermDays, creditLimit, status | code unik; email valid (dipakai `mailto:`) |
| **Supplier** | code, name, npwp, address, city, phone, email, contactName, paymentTermDays, leadTimeDays, status | code unik; email valid |
| **Mesin & Workstation** | code, name, type (`machine`/`workstation`), branchId, hoursPerDay, workDaysPerMonth, oeePct, hourlyRate, status | branch wajib Jakarta (produksi hanya di Jakarta) |
| **Cabang & Lokasi** | Cabang: code, name, address, isProduction; Lokasi: branchId, code, name (rak/area) | hapus cabang ditolak jika ada user/lokasi |
| **User** | name, email, roleId, branchId (null = semua), status, password demo | email unik; Superadmin saja yang boleh ubah role |
| **Role & Izin** | code, name, permissions[] (checkbox dikelompokkan per domain) | role bawaan 11 peran PRD tidak bisa dihapus, boleh diedit |

- **Referensi kecil** (satu layar, tab, memakai `ConfigTableEditor`): UoM, Kategori Part,
  Jenis Material. Field: code, name.
- Semua layar list: pencarian, filter status, sort, paging, klik baris → detail/edit,
  tombol **Impor CSV** (`ImportWizard`) dan **Ekspor** (`ExportDialog`) untuk Part,
  Customer, Supplier.
- Detail Part menampilkan kartu stok per cabang (nilai 0 sampai modul 003 ada).

### B. Peran & akun demo
Ganti 4 akun demo menjadi 13 sesuai PRD §3:
`admin, sales, salesmgr, purchasing, purchmgr, engineering, engmgr, ppic, production,
wh-jakarta, wh-surabaya, wh-medan, accounting` @demo.id, sandi `demo123`.
Izin modul ini: `master.<object>.read|write` (object: part, service, customer, supplier,
machine, branch, user, role, reference). Peran non-admin mendapat `master.*.read`; write hanya
Superadmin, kecuali Purchasing boleh `master.part.write` + `master.supplier.write` (PRD: tambah
part/vendor dari Purchase Request).

### C. Migrasi
`features/customers` dipindah menjadi `features/master` (sub-folder per objek) dengan
endpoint tetap `/master/customers`; namespace i18n `customers` dilebur ke `master`.
Modul `manufacturing` **tidak disentuh** di nomor ini (diganti di 007/008).

## Di luar cakupan
- Pengaturan perusahaan & penomoran ([Settings](../../02-settings/002-settings/spec.md)).
- Stok, harga rata-rata bergerak, histori part (003).
- Validasi "in use" lintas modul (kontrak 409 disiapkan, implementasi saat modul pemakai ada).
- Reset password, 2FA, upload file selain gambar part.

## Endpoint (ringkas; detail di header `*.api.ts`)
```
/master/parts | services | customers | suppliers | machines | branches | locations | users | roles
  GET list (q, status, page, pageSize, sort) · GET {id} · POST · PUT {id} · DELETE {id}
/master/references/{uom|categories|materials}   GET · PUT (bulk, dari ConfigTableEditor)
/master/parts/import  POST CSV → {created, updated, errors[]}
/master/permissions   GET  → daftar izin + label (untuk checkbox Role)
```

## Kriteria selesai
- [x] 13 akun demo bisa login; menu Master tampil sesuai izin
- [x] CRUD 8 master + referensi kecil berjalan, validasi 422/409 dari mock tampil di form
- [x] Impor CSV Part/Customer/Supplier dan ekspor berjalan
- [x] Seed: ≥60 part, 15 jasa, 30 customer, 20 supplier, 10 mesin/WS (Jakarta), 3 cabang + lokasi
- [x] Semua teks en + id; `pnpm check` lolos

Penyimpangan kecil dari spec dicatat di [todo.md](todo.md).
