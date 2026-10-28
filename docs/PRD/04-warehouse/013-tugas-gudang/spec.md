# Spec â€” 013 Tugas Gudang (layar tugas sebagai tempat kerja)

Status: **Selesai**

PRD: [003-warehouse/prd.md](../003-warehouse/prd.md) Â· Issue & keputusan: [issue-tugas-gudang.md](../003-warehouse/issue-tugas-gudang.md)

## Yang dibangun

### 1. Aksi langsung di layar tugas
- **Goods receipt**: klik baris â†’ dialog *Catat penerimaan* (form 012 yang sudah ada: hasil, pengirim,
  tanggal, dokumen). Setelah simpan, baris hilang dari daftar dan muncul di tab *Selesai*.
- **Picking SJ**: klik baris â†’ dialog detail SJ berisi item + ceklis per baris dan tombol
  **Selesai picking** (aktif bila semua baris diceklis). Memanggil `POST /sales/deliveries/{id}/pick`
  (stok keluar, status `picking â†’ in_transit`).

### 2. Tab Selesai (riwayat)
- Tab baru *Selesai*: dokumen, jenis, hasil, pelaku, waktu, cabang; filter rentang tanggal.
- Sumber riwayat: SJ `in_transit/received` (pelaku dari `activity`), GR (pencatat/penyetuju +
  tanggal), bon pengambilan `approved/rejected` (penyetuju + waktu), bon simpan `received`
  (penerima + waktu).
- Batas 100 baris terbaru per permintaan; tanpa paging di rilis ini.

### 3. Bon pengambilan
- **Setujui sebagian**: qty per item boleh < qty diminta; wajib **alasan** bila ada kekurangan.
  Stok keluar hanya sebesar qty disetujui.
- **Bukti terima**: `receiverName` **wajib**, foto/catatan opsional. Tersimpan di bon dan tampil di detail.
- Tolak tetap seperti sekarang (wajib alasan).

### 4. Bon simpan
- **Halaman detail** `/warehouse/bon-simpan/:id`: header, item, status, penerima.
- Tombol **Terima** hanya untuk Warehouse cabang; server mencatat `receivedBy` (nama user) dan
  `receivedAt` otomatis. PPIC hanya bisa melihat (403 bila aksi tulis).

### 5. KPI dari dokumen sumber
- Endpoint ringkasan menghitung per cabang user dari dokumen sumber:
  - `picking` = SJ berstatus `picking`;
  - `receipt` = PO `sent/partial` di cabang itu;
  - `picking_slip` = bon pengambilan `submitted`;
  - `storage_slip` = bon simpan `approved`.

### 6. Pencarian, filter, penugasan
- Pencarian nomor dokumen/WO; filter jenis, cabang (Superadmin), dan tanggal (dariâ€“sampai).
- **Penugasan ringan** per tugas: `assignee` (nama user), `priority` (normal/high/urgent), `note`.
  Disimpan di koleksi terpisah berkunci `taskId`; tampil di kolom prioritas + panel detail.
  Default: tanpa pemilik, prioritas `normal`.

## Perilaku & aturan
- Angka kartu = jumlah baris saat kartu difilter (sumber sama).
- Setujui sebagian: `0 < qty â‰¤ diminta`, total qty kurang > 0 â†’ alasan wajib (422).
- Bon simpan: penerima tidak bisa diubah setelah diterima.
- Semua aksi tetap dibatasi cabang user; Superadmin semua; PPIC read-only.
- Tugas hanya hilang dari daftar aktif karena **selesai** (pindah ke *Selesai*), bukan karena dihapus.

## Kriteria selesai
- Dari layar tugas: catat GR dan selesaikan picking tanpa pindah menu.
- Tab *Selesai* menampilkan pelaku & waktu untuk keempat jenis tugas.
- Setujui sebagian mengurangi stok sesuai qty disetujui saja; alasan wajib bila kurang.
- Bon simpan punya halaman detail; penerima tercatat otomatis; PPIC tidak bisa menerima.
- Kartu ringkas = jumlah baris filter; pencarian & filter bekerja.
- Penugasan/prioritas tersimpan dan tampil setelah reload.

## Di luar cakupan
Barcode/scan, put-away, mobile native, integrasi hardware, paging riwayat, SLA/tenggat otomatis.