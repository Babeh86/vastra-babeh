# PRD â€” 012 Persetujuan Penerimaan (Purchasing)

Status: **Selesai**

Modul: 09-purchase Â· Rujukan: [PRD induk Â§4.9](../../../PRD.md) Â· Revisi dari: [PRD Purchase 009](../009-purchase/prd.md) Â· Terkait: [PRD Warehouse 012](../../04-warehouse/012-penerimaan-gudang/prd.md), [PRD Accounting 012](../../10-accounting/012-ap-invoice/prd.md)

## Tujuan
Purchasing memantau penerimaan barang dari vendor dan memutuskan setiap GR: disetujui, atau minta
vendor mengganti barang kurang/reject. Setelah disetujui, tagihan vendor (AP) dibuat sebagai draft di
Accounting dan menunggu invoice dari supplier.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan (cabang / milik sendiri / semua) |
|---|---|---|
| Purchasing | Memantau GR, menyetujui GR, meminta vendor mengganti | Pusat |
| Purchasing Manager | Semua yang dilakukan Purchasing | Pusat |
| Superadmin | Semua | Semua |

## Alur
```
GR dicatat Warehouse â†’ "Menunggu Keputusan" â†’ Purchasing
  - Approve      â†’ GR "Disetujui" â†’ stok baik bertambah (Inventory)
                 â†’ draft AP di Accounting, status "Menunggu Invoice"
                 â†’ jika semua qty PO sudah diterima baik: PO "All Received"
  - Minta ganti  â†’ GR "Minta Ganti" (alasan + tanggal jatuh tempo + tindakan)
                 â†’ email ke vendor â†’ PO tetap terbuka (Partial)
                 â†’ penggantian datang sebagai GR baru â†’ kembali ke alur di atas
```

## Fitur
- **Daftar penerimaan (worklist)**: semua GR menunggu keputusan, dengan nomor PO, cabang gudang, vendor,
  dan qty kurang/reject.
- **Setujui GR**: menyetujui qty baik. Stok dan mutasi terjadi di sini (bukan saat Warehouse mencatat).
- **Minta ganti**: memilih tindakan (kirim kekurangan, ganti barang reject) dan tanggal jatuh tempo,
  lalu mengirim email ke vendor. Tercatat di GR.
- **Status PO**: PO tetap *Partial* selama masih ada sisa qty yang belum diterima baik, termasuk saat
  ada GR yang diminta ganti.

## Aturan bisnis
- Hanya GR berstatus *Menunggu Keputusan* yang bisa disetujui atau diminta ganti.
- Approve membuat draft AP di Accounting dengan status **"Menunggu Invoice"**. AP belum boleh diakui
  sebelum invoice supplier dicatat (lihat PRD Accounting 012).
- Minta ganti **tidak** mengubah stok dan **tidak** menutup PO. PO tetap terbuka sampai ada GR
  pengganti yang disetujui dan qty PO terpenuhi.
- Close Order tetap dilakukan Purchasing, tetapi tidak lagi membuat AP (AP dibuat saat GR disetujui).
- Setiap keputusan tercatat (siapa, kapan, keputusan, alasan).

## Hubungan dengan modul lain
- **Masuk**: GR dari Warehouse (PRD Warehouse 012); PO (009).
- **Keluar**: stok baik ke Inventory (003) dan mutasi; draft AP ke Accounting (010); email ke vendor
  (penggantian); status PO ke PPIC (007) agar MRP memperhitungkan sisa.

## Di luar cakupan
- Retur barang reject ke vendor (dokumen terpisah yang sudah ada).
- Pembayaran ke vendor dan pencatatan invoice (Accounting).
- Penilaian vendor.

## Pertanyaan terbuka
- Tidak ada.

## Keputusan
- 2026-10-28: Purchasing memutuskan setiap GR (approve atau minta ganti). Keputusan tercatat di GR.
- 2026-10-28: Approve memicu stok dan draft AP "Menunggu Invoice". Minta ganti menjaga PO terbuka.
- 2026-10-28: Revisi dari 009: AP tidak lagi dibuat saat Close Order, tetapi saat GR disetujui.
- 2026-10-28: Pengingat GR "Minta Ganti" memakai **tanggal jatuh tempo** yang diisi Purchasing; tidak ada
  pengingat otomatis di prototipe.
