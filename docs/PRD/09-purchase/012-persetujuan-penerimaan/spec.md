# Spec â€” 012 Persetujuan Penerimaan (Purchasing)

Status: **Selesai**

Turunan dari [prd.md](prd.md). Lintas modul: lihat [spec Warehouse 012](../../04-warehouse/012-penerimaan-gudang/spec.md) dan [spec Accounting 012](../../10-accounting/012-ap-invoice/spec.md).

## Yang dibangun
1. **Menu "Persetujuan Penerimaan"** di grup Pembelian (`/purchase/receipts`, pengganti "Goods Receipt"). Berisi GR *Menunggu Keputusan* dan *Minta Ganti*.
2. **Setujui GR**: qty baik masuk Inventory (mutasi `PURCHASE_IN`, harga PO), reject masuk gudang reject tanpa nilai (`MANUAL_IN`, store `reject`). Membuat draft AP di Accounting.
3. **Minta Ganti**: pilih tindakan (kirim kekurangan / ganti reject), tanggal jatuh tempo, alasan. Mengirim email (mock: dicatat). PO tetap *Partial*.
4. **Status PO** dihitung dari GR yang *Disetujui*: *Partial* jika ada sisa, *Diterima penuh* jika qty baik seluruh item â‰¥ qty PO.
5. Tombol "Setujui PO" tetap seperti sekarang (approval PO, bukan GR).

## Perilaku
- Hanya GR *Menunggu Keputusan* yang bisa disetujui atau diminta ganti.
- Approve tidak boleh gagal sebagian: stok, PO, dan AP ditulis bersama (bila salah satu gagal, semua dibatalkan).
- Minta ganti tidak mengubah stok dan tidak menutup PO.
- Penggantian dicatat sebagai GR baru, bukan mengedit GR lama.

## Kriteria selesai
- Approve GR â†’ stok bertambah sebesar qty baik; mutasi tercatat; AP draft *Menunggu invoice* muncul di Accounting dengan nominal qty baik Ã— harga PO.
- Minta ganti â†’ GR berstatus *Minta Ganti*, PO status tetap *Partial*, stok tidak berubah.
- Peran Warehouse tidak melihat tombol approve (403 dari server bila dipaksa).
- Menu *Goods Receipt* di grup Pembelian diganti; tidak ada duplikat.

## Di luar cakupan
Retur barang reject ke vendor, pembayaran, pengingat otomatis untuk GR *Minta Ganti*, email sungguhan (prototipe hanya mencatat).
