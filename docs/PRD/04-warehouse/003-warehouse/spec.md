# Spec — 003 Warehouse · Rilis Retur Reject ke Vendor

Status: **Disetujui** · Branch: `dev/003-warehouse-retur-reject` · Rujukan: [issue.md](issue.md)

## Tujuan
Gudang dapat mengembalikan barang **reject** dari penerimaan pembelian ke vendor, tercatat sebagai
dokumen resmi yang mengurangi stok gudang reject — menggantikan pencatatan manual di luar sistem.

## Cakupan

### A. Dokumen Retur Reject
- Dibuat **dari satu Goods Receipt** (`grId`) yang memiliki baris reject.
- Baris hanya boleh material yang **qty reject**-nya masih ada sisa (reject − sudah diretur).
- Menyimpan: nomor otomatis, vendor, nomor PO, GR asal, cabang, gudang asal (reject),
  catatan, pembuat, dan tanggal.
- Status: **`draft` → `sent`** (dikirim ke vendor). Draft boleh diubah/dihapus; `sent` final.
- Saat `sent`: stok **gudang reject berkurang** sebesar qty retur (mutasi keluar tanpa nilai).

### B. Halaman
- **Daftar retur** (`/warehouse/returns`) — tab Semua/Draft/Dikirim, pencarian nomor/PO/vendor.
- **Detail retur** (`/warehouse/returns/{id}`) — baris material + qty, vendor, PO, GR asal,
  riwayat aksi, tombol **Kirim** (dari draft), **Hapus** (draft), dan **Cetak** surat pengantar.
- **Dari Goods Receipt**: tombol **"Retur ke vendor"** pada baris GR yang punya reject → membuat draft
  berisi semua sisa reject (bisa diubah di detail).

### C. Layar Tugas Gudang
- Tugas baru jenis **`vendor_return`** untuk retur berstatus **draft** (menunggu dikirim), dengan
  tautan ke halaman detail.

### D. Izin
- `warehouse.movement.write` untuk membuat/mengubah/mengirim/menghapus, dibatasi cabang user.
- Baca: `warehouse.movement.read`.

## Endpoint
```
GET    /warehouse/vendor-returns?status=&q=     → VendorReturn[]
GET    /warehouse/vendor-returns/{id}           → VendorReturn
POST   /warehouse/vendor-returns { grId, lines, note? } → 201 (draft) | 422
PUT    /warehouse/vendor-returns/{id} { lines, note }   → draft | 409 bila sudah dikirim
POST   /warehouse/vendor-returns/{id}/send      → sent (stok reject −) | 409
DELETE /warehouse/vendor-returns/{id}           → 204 | 409 bila sudah dikirim
```

`VendorReturn` = `{ id, number, grId, grNumber, poNumber, vendorName, branchId, status, lines:
[{ partCode, partName, uom?, qtyRejected, qtyReturned, qty }], note?, createdBy, createdAt, sentAt?,
sentBy? }`.

## Di luar cakupan
Nota kredit, approval Purchasing, foto bukti kirim, barcode/scan.

## Kriteria selesai
- [ ] Retur hanya bisa dibuat dari GR yang punya reject; qty tidak melebihi sisa reject.
- [ ] Draft bisa diubah & dihapus; setelah dikirim tidak bisa (409).
- [ ] Kirim mengurangi stok gudang reject sebesar qty retur dan tercatat di buku stok.
- [ ] Tugas "retur vendor" muncul di layar tugas selama masih draft.
- [ ] Halaman daftar & detail + cetak berfungsi; teks en + id; `pnpm check` lolos.
