# PRD â€” 012 Penerimaan Barang (Gudang)

Status: **Selesai**

Modul: 04-warehouse Â· Rujukan: [PRD induk Â§4.4](../../../PRD.md) Â· Terkait: [PRD Purchase 012](../../09-purchase/012-persetujuan-penerimaan/prd.md), [PRD Accounting 012](../../10-accounting/012-ap-invoice/prd.md)

## Tujuan
Penerimaan barang dari vendor menjadi tugas Gudang, bukan Pembelian. Gudang memilih PO yang dikirim ke
cabangnya dan mencatat penerimaan (Goods Receipt / GR). Penerimaan **belum final** sampai Purchasing
menyetujuinya, sehingga barang baik masuk stok hanya setelah disetujui.

## Pengguna & peran
| Peran | Yang dilakukan | Cakupan (cabang / milik sendiri / semua) |
|---|---|---|
| Warehouse (tiap cabang) | Memilih PO terkirim ke cabangnya, mencatat GR (lengkap / sebagian / reject / retur), melihat status GR-nya | Cabang sendiri |
| Purchasing | Memantau, menyetujui GR, atau meminta vendor mengganti | Pusat (lihat PRD Purchase 012) |
| Superadmin | Semua | Semua |

## Alur
```
PO "Sent to Vendor" / "Partial" (cabang gudang tujuan)
  â†’ Warehouse pilih PO â†’ catat GR:
      - qty baik      â†’ menunggu keputusan (stok BELUM bertambah)
      - qty kurang    â†’ dicatat, tidak masuk stok
      - qty reject    â†’ dicatat, ditampung di gudang reject (tanpa nilai)
  â†’ GR berstatus "Menunggu Keputusan" â†’ Purchasing
      - Approve      â†’ qty baik masuk Inventory + mutasi; PO diperbarui
      - Minta ganti  â†’ GR tercatat "Minta Ganti"; PO tetap terbuka
  â†’ Penggantian datang sebagai GR baru (boleh beberapa GR per PO)
  â†’ Retur reject ke vendor: dokumen terpisah yang sudah ada (tidak berubah)
```

## Fitur
- **Menu "Penerimaan Barang"** di grup Gudang. Menu di grup Pembelian dihapus.
- **Daftar PO terkirim per cabang**: hanya PO yang dikirim ke gudang cabang pengguna dan masih punya
  sisa qty (status *Sent to Vendor* / *Partial*).
- **Catat GR**: pilih PO, isi qty baik, kurang, dan reject per item, dengan alasan untuk kurang dan
  reject. Boleh beberapa GR untuk satu PO; qty kumulatif tidak boleh melebihi qty PO.
- **Daftar GR**: status per GR (Menunggu Keputusan, Disetujui, Minta Ganti), nomor PO, tanggal, dan
  pencatat.
- **Mutasi**: setiap GR yang disetujui menghasilkan mutasi masuk di riwayat barang keluar-masuk untuk
  qty baik; qty reject masuk gudang reject tanpa nilai.

## Aturan bisnis
- Hanya Warehouse gudang tujuan PO (atau Superadmin) yang bisa mencatat GR untuk PO itu (403 bila
  cabang lain).
- Qty baik + kurang + reject per item tidak boleh melebihi sisa qty PO.
- **Stok baik tidak berubah saat GR dicatat**; baru berubah setelah Purchasing menyetujui.
- Reject masuk gudang reject **tanpa nilai**. Kurang tidak masuk stok.
- GR yang sudah disetujui tidak bisa diubah. Koreksi dilakukan dengan GR baru.
- Setiap perubahan tercatat (siapa, kapan, apa).

## Hubungan dengan modul lain
- **Masuk**: PO terkirim (009 Purchase), dengan gudang tujuan dan qty.
- **Keluar**: mutasi qty baik ke Inventory (003) dan riwayat barang keluar-masuk; status GR disetujui ke
  Purchase (009) untuk menghitung sisa PO dan membuat draft AP (010 Accounting).

## Di luar cakupan
- Retur ke vendor (tetap dokumen terpisah yang sudah ada).
- Penerimaan tanpa PO (tetap hanya Superadmin lewat barang masuk manual).
- Barcode/scan wajib, stok per rak.

## Pertanyaan terbuka
- Tidak ada.

## Keputusan
- 2026-10-28: Penerimaan barang pindah dari menu Pembelian ke grup Gudang. Penerimaan final hanya
  setelah disetujui Purchasing, menggantikan perilaku sebelumnya (penerimaan langsung dianggap final).
- 2026-10-28: GR boleh beberapa kali per PO. Penggantian dari vendor datang sebagai GR baru.
- 2026-10-28: Qty reject masuk gudang reject tanpa nilai; qty kurang tidak masuk stok.
- 2026-10-28: **Hasil penerimaan ditentukan Gudang** saat mencatat — *Diterima seluruhnya*, *Ada reject*,
  atau *Kurang* — dihitung dari qty yang diisi agar label tidak bertentangan dengan angka. Status ini
  terpisah dari status persetujuan Purchasing.
- 2026-10-28: GR mencatat **pengirim** (driver/ekspedisi/nomor kendaraan) dan **dokumen** (surat jalan,
  foto reject, bukti terima). Detail GR menampilkan **detail PO sebagai pembanding** (qty PO, harga,
  total, termin, alamat kirim) beserta penanda "Sesuai PO" per item.
- 2026-10-28: Pada prototipe, dokumen hanya menyimpan metadata (nama, ukuran, tipe) karena tanpa backend.
