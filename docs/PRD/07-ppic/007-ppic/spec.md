# Spec — 007 PPIC · Rilis Bon Pengambilan

Status: **Disetujui** · Branch: `dev/007-ppic-bon` · Rujukan: [issue.md](issue.md)

## Tujuan
PPIC dapat **memeriksa hasil bon pengambilan**: apa yang dikeluarkan gudang (boleh sebagian),
apa yang ditolak dan alasannya, membatalkan bon sebelum disetujui, serta mengembalikan **sisa bahan**
ke gudang setelah produksi — dengan stok hanya bertambah setelah gudang menerima.

## Cakupan

### A. Detail bon (PPIC)
- Halaman `/ppic/bons/{id}` berisi: nomor bon, WO, project/SO, cabang, pemohon, tanggal, status.
- Tabel baris: material, **qty diminta**, **qty dikeluarkan**, selisih, satuan.
- **Alasan penolakan** gudang tampil jelas bila `rejected`.
- Riwayat: dibuat → disetujui/ditolak (siapa, kapan) → retur (bila ada).
- Tombol **Cetak** memakai `PrintPreview` (kop surat perusahaan).

### B. Persetujuan sebagian (Gudang) — halaman detail sendiri
- Halaman **`/warehouse/bon-pengambilan/{id}`** milik gudang: identitas bon, baris material dengan
  **qty diminta**, **stok tersedia di cabang**, **qty disetujui** (input, default = min(diminta, stok)),
  dan selisih.
- Tombol **Setujui** mengirim `POST /warehouse/bon-pengambilan/{id}/approve` dengan
  `lines: [{ partCode, qty }]`. Tanpa `lines` → disetujui penuh.
- Qty disetujui tidak boleh melebihi qty diminta **dan** stok tersedia; stok keluar sebesar qty itu
  (`PROD_ISSUE`). Baris dengan qty 0 tidak mengeluarkan stok.
- Bon menyimpan `issuedQty` per baris, `issuedAt`, `issuedBy`. Status tetap `approved`.
- Tombol **Tolak** dengan alasan → status `rejected`.
- Halaman ini juga menampilkan **retur sisa bahan** yang menunggu diterima, dengan tombol
  **Terima retur** (stok masuk) — menggantikan aksi di layar Tugas Gudang.
- Layar **Tugas Gudang** hanya menautkan ke halaman ini (buka bon), tidak lagi memuat dialog setujui.

### C. Batal (PPIC)
- `POST /ppic/bons/{id}/cancel` hanya bila status `submitted`; status → `cancelled`,
  mencatat alasan + siapa + kapan.
- Setelah `approved`, tombol batal tidak ada — koreksi lewat **retur sisa bahan**.

### D. Retur sisa bahan
- `POST /ppic/bons/{id}/returns` (PPIC) dengan `lines: [{ partCode, qty }]` — qty ≤ qty dikeluarkan
  dan ≤ sisa yang belum diretur. Status `submitted`.
- `POST /ppic/returns/{id}/receive` (Gudang cabang) → stok masuk kembali (`MANUAL_IN`,
  counterparty produksi) → status `received`, catat siapa & kapan.
- `POST /ppic/returns/{id}/cancel` (PPIC) selama masih `submitted`.
- Daftar retur tampil di halaman detail bon.

### E. Daftar bon (PPIC)
- Klik baris → halaman detail (bukan ke menu gudang).
- Kolom status memuat **alasan penolakan** sebagai baris kecil.
- Filter status: Semua / Menunggu / Disetujui / Ditolak.

## Endpoint
```
GET  /ppic/bons/{id}                    → PpicBon (lines + issuedQty + riwayat retur)
POST /ppic/bons/{id}/cancel {reason}    → PpicBon | 409 (sudah disetujui)
POST /ppic/bons/{id}/returns {lines}    → MaterialReturn | 422
GET  /ppic/returns?status=              → MaterialReturn[]
POST /ppic/returns/{id}/receive         → MaterialReturn (stok masuk)
POST /ppic/returns/{id}/cancel {reason} → MaterialReturn
POST /warehouse/bon-pengambilan/{id}/approve {lines?} → BonPengambilan (sebagian diperbolehkan)
POST /warehouse/bon-pengambilan/{id}/reject {reason}   → BonPengambilan (rejected)
GET  /warehouse/bon-pengambilan/{id}                   → BonPengambilan (+ retur terkait)
```

## Rute UI
```
/ppic/bons                     daftar bon (PPIC)
/ppic/bons/{id}                detail bon (PPIC): diminta vs dikeluarkan, batal, retur, cetak
/warehouse/bon-pengambilan/{id}  detail bon (Gudang): setujui sebagian / tolak / terima retur
```

## Izin
- PPIC: `ppic.control.read` (lihat), `ppic.control.write` (batal, buat retur).
- Gudang: `warehouse.movement.write` (setujui bon, terima retur), cakupan cabang.

## Di luar cakupan
Kitting/scan barcode, split/merge WO, roll-up project, status OR otomatis, MPS, costing,
Library Produk.

## Kriteria selesai
- [ ] Bon punya halaman detail dengan qty diminta vs dikeluarkan dan alasan penolakan.
- [ ] Gudang punya halaman detail bon sendiri; bisa menyetujui sebagian; stok keluar sesuai qty disetujui.
- [ ] PPIC bisa membatalkan bon selama belum disetujui; setelah disetujui tidak bisa.
- [ ] Retur sisa bahan dibuat PPIC dan baru menambah stok setelah gudang menerima.
- [ ] Bon & retur bisa dicetak; teks en + id; `pnpm check` lolos.
