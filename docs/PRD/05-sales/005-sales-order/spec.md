# Spec — 005 Sales: SO, Deliveries, Return

Status: **Draft**

Branch: `dev/005-sales-order` · Rujukan: [PRD §4.5](../../../PRD.md)

## Tujuan
Quotation Won otomatis menjadi SO; SO dikonfirmasi lalu dikirim (boleh bertahap) lewat surat jalan
yang stoknya dikeluarkan Warehouse dan diterima customer dengan bukti foto; barang salah/reject
bisa diretur dengan dampak stok yang benar.

## Alur

```
Quotation Won (+PO) ──otomatis──> SO Open
SO Open ──Konfirmasi: "PO & quotation sesuai?"──┬─ Tidak → SO Cancelled, quotation kembali Negotiation (revisi)
                                                └─ Ya ──┬─ Customer: cek stok cabang → Confirmed
                                                        └─ Engineering: → Di PPIC (diteruskan ke Order Request, 007)
SO Confirmed ──Buat surat jalan (qty ≤ sisa)──> SJ Menunggu konfirmasi
SJ ──Sales konfirmasi──> Picking (tugas Warehouse cabang) ──Warehouse: barang diambil (stok keluar)──>
   Dalam pengiriman ──Bukti terima: foto + nama penerima──> Diterima ──(ada retur)──> Retur part
SO: Confirmed → Terkirim sebagian → Terkirim (semua qty diterima)        (Invoiced/Closed di 010)

Sales Return: pilih SJ Diterima → baris + qty + alasan → Diajukan ──Warehouse terima──> Diterima
   Salah part → stok kembali (+ nilai, harga Inventory); Reject → gudang reject (tanpa nilai)
   (+) tombol "Buat SO pengganti" untuk baris yang diretur
```

## Peran per cabang (keputusan 2026-10-05)
- **Sales, Sales Manager, Warehouse, Accounting ada di tiap cabang** (Jakarta, Surabaya, Medan).
- Sales melihat dokumen miliknya; **Sales Manager melihat semua dokumen penjualan cabangnya** dan
  menyetujui diskon hanya untuk cabangnya; Superadmin semua cabang.
- **Cabang pemenuhan SO = cabang SO** (cabang sales), tidak diganti. Kekurangan stok dipenuhi lewat
  transfer dari cabang lain.
- Picking surat jalan & penerimaan retur oleh Warehouse cabang SO.
- Ikut diterapkan ke quotation (004): visibilitas & approval Sales Manager dibatasi cabangnya.
- Akun demo ditambah: Sales Manager Surabaya & Medan, Accounting Jakarta/Surabaya/Medan (Sales per
  cabang dan Warehouse per cabang sudah ada).

## Status
| Dokumen | Status |
|---|---|
| SO | Open · Confirmed · Di PPIC · Terkirim sebagian · Terkirim · Cancelled |
| Surat jalan | Menunggu konfirmasi · Picking · Dalam pengiriman · Diterima · Retur part · Dibatalkan |
| Sales return | Diajukan · Diterima · Dibatalkan |

## Cakupan — layar (menu "Penjualan")

### A. Sales Order — `/sales/orders` (P-02)
- Toggle **Customer / Engineering** (mengikuti jalur quotation), tab status, cari nomor/customer/PO.
- Kolom: nomor SO, customer, PO customer, total, progres kirim (qty diterima/dipesan), status, sales.
- KPI: SO open, siap dikirim, terkirim sebagian, nilai SO bulan ini.
- Sales melihat miliknya; Manager & Superadmin semua.

### B. Detail SO — `/sales/orders/:id` (P-04)
- Kepala: customer, PO customer (nomor, tanggal, file), quotation asal (link), cabang (= cabang
  sales, tempat barang dikirim), sales, termin.
- Baris: item, qty dipesan, terkirim, diretur, **sisa**, harga, jumlah; untuk part tampil **stok di
  cabang pemenuhan** dengan tanda kurang.
- Ringkasan harga (sama dengan quotation), surat jalan & retur terkait, riwayat.
- Aksi: **Konfirmasi** (dialog Ya/Tidak; saat Ya untuk jalur Customer tampil hasil cek stok —
  kekurangan per part + tombol **Minta transfer** dari cabang lain), **Buat surat
  jalan**, **Batalkan** (alasan; hanya bila belum ada pengiriman), Cetak.

### C. Surat jalan — `/sales/deliveries` + `/sales/deliveries/:id` (P-02 + P-04)
- Dibuat dari SO: pilih baris + qty (default sisa; tidak boleh melebihi sisa). Baris jasa tidak
  ikut (jasa ditagih, bukan dikirim). Nomor `SJ/{CABANG}/…`.
- Aksi per status:
  - Menunggu konfirmasi → **Konfirmasi kirim** (Sales) → Picking.
  - Picking → **Barang sudah diambil** (Warehouse cabang itu) → stok `SALES_OUT` (part dari
    `stock`; item jalur Engineering belum menggerakkan stok) → Dalam pengiriman. Stok kurang → 409.
  - Dalam pengiriman → **Bukti terima**: foto (wajib), nama penerima (wajib), tanggal, catatan →
    Diterima. SO ikut terupdate.
  - Batalkan (alasan) selama belum dikirim.
- Daftar dengan tab status; Warehouse otomatis melihat tab "Picking" cabangnya.
- **Cetak surat jalan**: layout seperti quotation tanpa harga, judul **SURAT JALAN**, nomor SO & PO
  customer, alamat kirim, tabel barang (qty, satuan), kolom tanda tangan **Pengirim / Penerima /
  tanggal** di bawah.

### D. Sales Return — `/sales/returns` (P-02 + form modal + detail)
- Buat: pilih SJ Diterima → baris (qty ≤ terkirim − sudah diretur) + alasan **Salah part** /
  **Reject** + catatan. Nomor `RTN/…`. SJ berstatus **Retur part**.
- **Terima barang retur** (Warehouse cabang SJ): Salah part → `RETURN_IN` ke `stock` (bernilai,
  harga Inventory); Reject → `RETURN_IN` ke `reject` (tanpa nilai). Status Diterima.
- `(+)` **Buat SO pengganti**: SO baru (Open) berisi part yang diretur dengan harga SO asal —
  pengganti manual sesuai PRD, hanya dipercepat.

### E. `(+)` Customer 360 — `/sales/customers/:id` (P-04)
Satu halaman per customer: ringkasan (total SO 12 bulan, quotation terbuka, win rate), daftar
quotation, SO, surat jalan, retur. Dibuka dari nama customer di layar penjualan. Bisa dicoret.

## Perubahan pada 004
- Saat quotation **Won**, SO dibuat otomatis (status Open) dan nomor SO tampil menggantikan badge
  "Menunggu SO" (link ke SO).

## Aturan server (mock)
- SO dibuat hanya dari quotation Won (satu quotation = satu SO); baris & harga disalin dari quotation.
- Konfirmasi hanya dari Open. "Tidak sesuai" → SO Cancelled + quotation dibuka ke Negotiation.
- Qty SJ ≤ sisa SO per baris; picking hanya oleh Warehouse cabang SJ (403), stok cukup (409).
- Bukti terima wajib foto + nama penerima (422).
- Qty retur ≤ terkirim − sudah diretur per baris; terima retur hanya Warehouse cabang SJ.
- Semua mutasi stok lewat `post()` yang sudah ada.

## Endpoint
```
GET  /sales/orders?q=&kind=&status=&page=…   GET /sales/orders/summary   GET /sales/orders/{id}
POST /sales/orders/{id}/confirm  { matches: boolean, note? }
POST /sales/orders/{id}/cancel   { reason }
GET  /sales/orders/{id}/stock    → kekurangan per part di cabang pemenuhan
GET  /sales/deliveries?status=&branchId=&q=   GET /sales/deliveries/{id}
POST /sales/deliveries  { soId, lines:[{lineId, qty}], shipTo?, note? }   → 201
POST /sales/deliveries/{id}/confirm | pick | cancel {reason}
POST /sales/deliveries/{id}/pod  { receiverName, receivedAt, photo:{name,size,type}, note? }
GET  /sales/returns?status=  GET /sales/returns/{id}
POST /sales/returns  { deliveryId, lines:[{lineId, qty, reason: wrong_part|reject}], note? }  → 201
POST /sales/returns/{id}/receive | cancel {reason}
POST /sales/returns/{id}/replacement-order   → 201 SO
GET  /sales/customers/{id}/overview           (Customer 360)
```

## Seed demo
- SO untuk setiap quotation Won di seed 004 (±12): campuran Terkirim, Terkirim sebagian,
  Confirmed, Open, 1 Di PPIC (jalur Engineering), 1 Cancelled.
- Surat jalan: Diterima (dengan bukti), Dalam pengiriman, Picking (tugas Warehouse), Menunggu
  konfirmasi — dibuat lewat `post()` sehingga riwayat stok cocok.
- 2 retur: 1 Diterima (reject), 1 Diajukan (salah part, menunggu Warehouse).

## Di luar cakupan
- Invoice & AR (010), Order Request PPIC & stok FG untuk item engineering (007/008), dashboard (011),
  ongkos kirim/ekspedisi, tanda tangan digital, upload file sungguhan.

## Kriteria selesai
- [x] Close (Won) quotation membuat SO; nomor SO tampil di quotation
- [x] Konfirmasi "Tidak" membatalkan SO & membuka quotation; "Ya" menampilkan cek stok + minta transfer
- [x] SJ bertahap: qty tidak boleh melebihi sisa; SO menjadi Terkirim sebagian → Terkirim
- [x] Picking oleh Warehouse cabang itu mengurangi stok; cabang lain 403; stok kurang 409
- [x] Bukti terima wajib foto + nama penerima; SJ tercetak dengan kolom pengirim/penerima
- [x] Retur salah part menambah stok (bernilai); reject masuk gudang reject; SO pengganti bisa dibuat
- [x] Sales Manager Surabaya hanya melihat & menyetujui dokumen cabang Surabaya
- [x] Semua teks en + id; `pnpm check` lolos
