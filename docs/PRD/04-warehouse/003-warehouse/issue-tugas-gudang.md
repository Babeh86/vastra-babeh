# Issue — Tugas Gudang (Layar Tugas)

Status: **Disetujui** (intent, 2026-10-28) · Modul: 04-warehouse · Rujukan: [prd.md](prd.md) · [spec.md](spec.md) · Terkait: [Penerimaan Barang 012](../012-penerimaan-gudang/prd.md)

## Ringkasan

Layar **Tugas gudang** sudah terpasang dan setiap tugas (picking SJ, goods receipt, bon pengambilan,
bon simpan) kini **bisa diklik** — baris membuka detail, kartu ringkas di atas memfilter daftar atau
memindah tab. Gap yang tersisa bukan "belum ada layar", melainkan **kedalaman tindakan** dan
**ketertelusuran**: tugas hilang tanpa jejak setelah dikerjakan, hanya sebagian tugas bisa
diselesaikan langsung dari layar ini, dan tidak ada penugasan/prioritas.

## Kondisi saat ini (terverifikasi di kode)

| Bagian | Kondisi | Bukti |
|---|---|---|
| Sumber tugas | Agregat 4 jenis: picking SJ (005), goods receipt (009/012), bon pengambilan (007), bon simpan (008) | `mocks/warehouse-bon.mock.ts` → `GET /warehouse/tasks` |
| Cakupan cabang | Semua tugas difilter cabang user; Superadmin semua | `branchOf(user)` di handler yang sama |
| Daftar & detail | Baris dapat diklik → `DetailModal`; GR menampilkan detail PO (vendor, item, qty, harga) | `WarehouseTasksPage`, `TaskDetailModal` |
| Kartu ringkas | Dapat diklik: Picking SJ / Goods receipt memfilter jenis; Bon pengambilan / Bon simpan pindah tab | `WarehouseTasksPage` (`pickCard`) |
| Aksi di layar ini | Bon pengambilan: Setujui / Tolak. Bon simpan: Terima (stok FG masuk) | `useBonPengambilanAction`, `useBonSimpanReceive` |
| Tugas goods receipt | Hanya menautkan ke halaman Penerimaan; pencatatan GR di layar lain | `href: "/warehouse/receipts"` |
| Tugas picking SJ | Hanya menautkan ke halaman Surat jalan; tidak ada aksi picking di sini | `href: "/sales/deliveries"` |
| Riwayat tugas | **Tidak ada** — tugas hilang dari daftar setelah diproses | tidak ada filter "selesai" |
| Pencarian/filter | Hanya lewat kartu (jenis) dan tab; tidak ada pencarian nomor/cabang | `WarehouseTasksPage` |

## Gap

### P0 — alur yang belum utuh
1. **Tugas goods receipt tidak bisa diselesaikan dari layar tugas.** Gudang harus pindah ke menu
   Penerimaan untuk mencatat GR. Idealnya baris tugas membuka dialog catat penerimaan langsung.
2. **Tugas picking SJ tidak punya aksi di layar tugas.** Baris hanya membuka daftar surat jalan;
   gudang mencari ulang SJ-nya. Belum ada tombol "mulai picking / selesai picking" dari sini.
3. **Tidak ada riwayat / arsip tugas.** Tidak ada tab "Selesai" berisi siapa mengerjakan, kapan, dan
   hasilnya (disetujui/ditolak/diterima).
4. **Bon simpan hanya modal, belum ada halaman detail** dan belum bisa dilihat PPIC dari modulnya.

### P1 — kontrol & ketertelusuran
5. **Kartu KPI belum menampilkan beban kerja per jenis secara akurat**: picking & receipt dihitung
   dari daftar tugas, bukan dari dokumen sumber, dan tanpa filter cabang eksplisit.
6. **Tidak ada pencarian dan filter** (nomor dokumen, jenis, cabang, tanggal) untuk daftar panjang.
7. **Bon pengambilan belum mendukung persetujuan sebagian** dan belum ada bukti terima (nama
   penerima, foto).
8. **Bon simpan belum mencatat penerima** (nama, waktu terima, catatan) saat barang diterima.
9. **Tidak ada penugasan/prioritas** tugas (mis. tandai "dikerjakan oleh", target waktu, catatan).

### P2 — lanjutan
10. Barcode/scan untuk picking & penerimaan, penempatan (put-away), layout mobile untuk gudang.

## Sudah dibereskan (rilis 012)

- Baris dan kartu ringkas layar tugas **dapat diklik**.
- Detail tugas goods receipt menampilkan detail PO sebagai pembanding + tombol ke halaman Penerimaan.
- Tautan tugas goods receipt diperbaiki dari `/purchase/orders` ke `/warehouse/receipts`.

## Non-goals

Barcode/scan, put-away, aplikasi mobile native, integrasi hardware (timbangan/printer label).

## Dampak modul lain

- **Sales (005)**: picking surat jalan.
- **PPIC (007)**: bon pengambilan & bon simpan.
- **Purchase (009/012)**: goods receipt & persetujuan penerimaan.
- **Inventory (003)**: saldo & mutasi tetap satu-satunya jalur perubahan stok.

## Keputusan interview

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Aksi goods receipt di layar tugas | **Dialog catat GR langsung di layar tugas** (form yang sama: hasil, pengirim, dokumen) |
| 2 | Aksi picking SJ di layar tugas | **Ceklis item + Selesai picking** dari layar tugas |
| 3 | Riwayat / arsip tugas selesai | **Tab "Selesai"**: dokumen, jenis, hasil, pelaku, waktu; bisa difilter tanggal |
| 4 | Halaman detail bon simpan | **Halaman detail sendiri**; Warehouse bisa Terima, PPIC boleh melihat (read-only) |
| 5 | Akurasi kartu KPI | **Dihitung server-side dari dokumen sumber** per cabang user |
| 6 | Pencarian & filter | **Pencarian + filter jenis, cabang (Superadmin), dan rentang tanggal** |
| 7 | Bon pengambilan | **Setujui sebagian** (qty kurang + alasan) dan **bukti terima** (nama penerima + foto/catatan) |
| 8 | Penerima bon simpan | **Otomatis** dari user yang menekan Terima (nama + waktu), tampil di detail |
| 9 | Penugasan / prioritas | **Ya, rilis ini**: "dikerjakan oleh", prioritas (Normal/Tinggi/Urgent), catatan. Barcode/put-away/mobile tetap non-goal |

## Intent (disetujui)

Menyelesaikan **semua P0** dan **P1 terpilih**:

- **Layar tugas menjadi tempat kerja, bukan sekadar pengingat.** Goods receipt dicatat lewat dialog
  langsung, picking SJ bisa diceklis dan diselesaikan, bon pengambilan bisa disetujui **sebagian**
  dengan alasan dan dilengkapi bukti terima (nama penerima + foto/catatan), dan bon simpan punya
  halaman detail dengan penerima tercatat otomatis (user + waktu) serta dapat dilihat PPIC.
- **Ketertelusuran:** tab **Selesai** menampilkan tugas yang sudah diproses beserta hasil, pelaku, dan
  waktunya, sehingga tidak ada tugas yang hilang tanpa jejak.
- **Angka yang bisa dipercaya:** kartu ringkas dihitung server-side dari dokumen sumber per cabang,
  sehingga angka pada kartu sama dengan jumlah baris saat difilter.
- **Menemukan tugas dengan cepat:** pencarian nomor dokumen/WO plus filter jenis, cabang (Superadmin),
  dan rentang tanggal.
- **Penugasan ringan:** setiap tugas bisa ditandai pemilik ("dikerjakan oleh"), prioritas
  (Normal/Tinggi/Urgent), dan catatan.

**Non-goal yang tetap:** barcode/scan, put-away/penempatan rak, aplikasi mobile native, integrasi
hardware (timbangan/printer label).
