# Spec â€” 012 Penerimaan Barang (Gudang)

Status: **Selesai**

Turunan dari [prd.md](prd.md). Lintas modul: lihat [spec Purchase 012](../../09-purchase/012-persetujuan-penerimaan/spec.md) dan [spec Accounting 012](../../10-accounting/012-ap-invoice/spec.md).

## Yang dibangun
1. **Menu Penerimaan Barang** di grup Gudang (`/warehouse/receipts`). Menu *Goods Receipt* di grup Pembelian dihapus.
2. **Daftar PO terbuka cabang**: PO berstatus *Sent to Vendor* / *Partial* dengan `destinationBranchId` = cabang pengguna.
3. **Catat GR** per PO: qty baik, reject (+ alasan), kurang (dihitung = qty PO âˆ’ baik âˆ’ reject, tidak diisi). Boleh berkali-kali per PO.
4. **Daftar GR** dengan status: *Menunggu Keputusan*, *Disetujui*, *Minta Ganti*.
5. **Hasil penerimaan** ditentukan Gudang: *Diterima seluruhnya*, *Ada reject*, *Kurang* (diturunkan
   dari qty; lihat `conditionOf`).
6. **Detail PO sebagai pembanding** di dialog dan halaman detail (qty PO, harga, total, termin, alamat
   kirim) + penanda "Sesuai PO" per item.
7. **Pengirim** dan **dokumen** (surat jalan, foto reject, bukti terima) tercatat pada GR.
8. **Halaman detail GR** (`/purchase/receipts/:id`): item, hasil, pengirim, dokumen, riwayat keputusan.

## Perilaku
- Mencatat GR **tidak** mengubah stok dan **tidak** mengubah status PO.
- Reject saat dicatat tercatat di GR; masuk gudang reject **tanpa nilai** baru saat GR disetujui.
- GR yang sudah *Disetujui* atau *Minta Ganti* tidak bisa diubah.

## Kriteria selesai
- PO terkirim ke cabang X muncul di daftar penerimaan gudang cabang X, dan tidak muncul di cabang lain.
- Catat GR â†’ GR berstatus *Menunggu Keputusan*, stok dan PO tidak berubah.
- Menu Pembelian tidak lagi memuat "Goods Receipt"; tombol "Terima" di daftar PO dihapus.
- Peran Warehouse cabang lain mendapat 403 saat mencoba mencatat GR milik cabang ini.
- Tugas gudang "penerimaan" mengarah ke menu baru.

## Di luar cakupan
Retur ke vendor (dokumen terpisah), penerimaan tanpa PO, scan/barcode, upload dokumen penerimaan.
