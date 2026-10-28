# Plan â€” 012 AP: Menunggu Invoice â†’ Posted

Status: **Selesai**

Kontrak GR dan approve ada di [plan Purchase 012](../../09-purchase/012-persetujuan-penerimaan/plan.md).

## Perubahan data
```ts
type PayableStatus = "awaiting_invoice" | "draft" | "posted" | "partial" | "paid" | "overdue" | "void";
type Payable = {
  // ...field lama
  grNumber?: string;
  branchId?: string;
  paymentTermDays?: number; // disalin dari PO saat draft dibuat
  invoiceNumber?: string;   // diisi saat posted
  invoiceDate?: string;     // YYYY-MM-DD
  dueDate?: string;         // = invoiceDate + paymentTermDays; kosong sebelum posted
};
```
`draft` tetap ada untuk data lama; `awaiting_invoice` baru. `dueDate` lama (seed) tetap dipakai.

## Endpoint (mock `accounting.mock.ts`)
| Metode | Path | Izin | Efek |
|---|---|---|---|
| POST | `/accounting/payables/{id}/post` | `accounting.payable.write` | body `{ invoiceNumber, invoiceDate }`; hanya dari `awaiting_invoice`; 422 bila kosong atau tanggal < tanggal GR; â†’ `posted` |

Draft AP dibuat oleh handler approve GR (lihat plan Purchase 012), bukan oleh endpoint ini.

## Ringkasan
- `buildAccountingSummary`: `apTotal` dan `overdueAp` mengabaikan `awaiting_invoice`.

## File yang disentuh
| File | Perubahan |
|---|---|
| `features/accounting/accounting.api.ts` | Tipe status & field baru; hook `usePostPayable`. |
| `features/accounting/lib.ts`, `locales/{en,id}/accounting.json` | Label `awaiting_invoice` ("Menunggu invoice" / "Awaiting invoice"); kunci dialog. |
| `features/accounting/components/PostInvoiceDialog.tsx` (baru) | Form nomor + tanggal invoice (FormModal, zod). |
| `features/accounting/pages/PayablesPage.tsx` | Kolom PO/GR, tombol *Catat invoice* untuk `awaiting_invoice`. |
| `mocks/accounting.mock.ts` | Handler post; validasi 422 dengan `fieldErrors`. |
| `mocks/erp/accounting.ts` | `buildAccountingSummary` mengecualikan `awaiting_invoice`. |
| `mocks/erp/state.ts` | Tidak berubah (koleksi `payables` sudah ada). |

## Verifikasi
- Approve GR â†’ AP baru di daftar dengan status *Menunggu invoice*; ringkasan AP tidak berubah.
- Catat invoice dengan nomor & tanggal â†’ *Diposting*; ringkasan AP naik sebesar sisa AP.
- Kirim kosong â†’ pesan kesalahan muncul di field.
