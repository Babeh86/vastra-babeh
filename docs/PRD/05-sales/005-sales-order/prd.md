# PRD — 005 Sales: SO, Deliveries, Return

Status: **Draft**

Modul: 05-sales · Rujukan: [PRD induk §4.5](../../../PRD.md) · Sudah dibangun: [spec.md](spec.md)

## Tujuan
Quotation Won menjadi SO, SO dikonfirmasi lalu dikirim (boleh bertahap) lewat surat jalan dengan bukti
terima, dan barang salah/reject bisa diretur dengan dampak stok yang benar.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan |
|---|---|---|
| Sales | SO, surat jalan, retur miliknya | Milik sendiri |
| Sales Manager | Semua dokumen penjualan cabangnya | Cabang sendiri |
| Warehouse | Picking surat jalan, menerima barang retur | Cabang sendiri |
| Superadmin | Semua | Semua |

## Alur
```
Quotation Won → SO Open → Konfirmasi "PO & quotation sesuai?"
   Tidak → SO batal, quotation kembali Negotiation
   Ya, Customer    → cek stok cabang (kurang → minta transfer) → Confirmed
   Ya, Engineering → Di PPIC (007) → … → PPIC lapor siap kirim → Siap dikirim
SO → Surat jalan (qty ≤ sisa) → Picking (Warehouse, stok keluar) → Dalam pengiriman
   → Bukti terima (foto + nama) → Diterima → draft invoice (010)
Retur: SJ Diterima → baris + alasan → Warehouse terima → salah part ke stok / reject ke gudang reject
```

## Fitur
- Daftar & detail SO (toggle Customer/Engineering, progres kirim, stok cabang pemenuhan).
- Surat jalan bertahap dengan cetak (kolom pengirim/penerima), bukti terima wajib.
- Sales Return dengan tombol "Buat SO pengganti".
- Customer 360: quotation, SO, surat jalan, retur per customer.

## Perubahan dari keputusan 007–011
- **Status SO ditambah**: *Siap dikirim* (PPIC melapor barang jadi siap, jalur Engineering),
  *Invoiced* dan *Closed* (dari Accounting) (007/010).
- **Surat jalan jalur Engineering mengeluarkan stok FG project** (biaya aktual), tidak lagi tanpa
  pergerakan stok (008).
- **SO dibatalkan melepas stok tercadang** project-nya (007).
- **Retur setelah invoice** otomatis membuat **nota kredit** di Accounting (010).
- **Invoice DP** jalur Engineering bisa dibuat Accounting setelah SO dikonfirmasi (010).
- Customer 360 ditambah **invoice & sisa piutang** (010).

## Aturan bisnis
- Satu quotation Won = satu SO; baris & harga disalin, tidak bisa diubah di SO.
- Cabang pemenuhan = cabang SO; kekurangan lewat transfer.
- Qty SJ ≤ sisa SO; picking hanya Warehouse cabang SJ; stok cukup.
- Bukti terima wajib foto + nama penerima.
- Qty retur ≤ terkirim − sudah diretur.

## Hubungan dengan modul lain
- **Masuk**: quotation (004), stok (003), laporan siap kirim (007), FG project (008), status invoice (010).
- **Keluar**: Order Request ke PPIC (007), mutasi stok (003), draft invoice & nota kredit (010),
  Dashboard (011).

## Di luar cakupan
- Ongkos kirim/ekspedisi, tanda tangan digital.

## Pertanyaan terbuka
- **Surat jalan jalur Engineering sebelum semua sub-assy selesai**: usul tidak boleh; SJ hanya untuk qty
  FG yang sudah disimpan di gudang FG.

## Keputusan
- 2026-10-05: Sales, Sales Manager, Warehouse, Accounting per cabang; cabang pemenuhan = cabang SO.
- 2026-10-09: PRD ditulis ulang dari yang sudah dibangun + perubahan dari PRD 007–011.
