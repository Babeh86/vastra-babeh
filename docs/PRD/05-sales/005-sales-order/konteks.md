# Konteks — 005 Sales: SO, Deliveries, Return

Status: **Draft**

## Latar belakang
Melanjutkan alur penjualan di [PRD §4.5](../../../PRD.md): quotation yang Won (dengan PO customer)
menjadi **Sales Order**, SO dikirim lewat **Surat Jalan** yang barangnya diambil Warehouse, dan
barang yang salah/rusak kembali lewat **Sales Return**.

## Kondisi sekarang (setelah 004)
- Quotation Won menyimpan PO customer dan tampil "Menunggu SO".
- Buku stok (`post()` di `mocks/inventory`) sudah mendukung `SALES_OUT` dan `RETURN_IN`, store
  `stock`/`fg`/`reject`, stok tidak boleh minus, satu harga Inventory.
- Penomoran `salesOrder`, `deliveryNote` (`SJ/{BRANCH}/…`), `salesReturn` sudah ada di Settings.
- Kop surat + `PrintPreview`, `computeQuotation`, akun Warehouse per cabang, izin
  `sales.order|delivery|return.read|write` sudah dikatalogkan.

## Batasan
- PPIC (007) & Production (008) belum ada: SO jalur Engineering diteruskan ke PPIC sebagai status
  saja; item engineering belum punya stok FG, jadi surat jalannya belum menggerakkan stok.
- Invoice/AR (010) belum ada: SJ Diterima ditandai siap ditagih, pembuatan invoice nanti.
- Foto bukti terima = file gambar yang disimpan nama + pratinjau (tanpa upload sungguhan).
