# Plan â€” 013 Tugas Gudang

Status: **Selesai**

## Kontrak data

```ts
// Bon pengambilan: tambah keputusan & bukti terima
type BonPengambilan = {
  // ...field lama
  lines: { partCode; partName; qty /* diminta */; approvedQty?; unitCost? }[];
  approvedBy?: string; approvedAt?: string;
  partialReason?: string;
  receiverName?: string;
  proof?: { name: string; size: number; type: string }[];
  note?: string;
};

// Bon simpan: penerima otomatis
type BonSimpan = {
  // ...field lama
  receivedBy?: string; receivedAt?: string;
};

// Penugasan per tugas (koleksi baru)
type TaskMeta = {
  id: string;          // = taskId
  taskId: string;      // "gr-po-1" | "pick-sj-1" | "bp-1" | "bs-1"
  assignee?: string;
  priority: "normal" | "high" | "urgent";
  note?: string;
};

// Ringkasan & riwayat tugas
type TaskSummary = { picking: number; receipt: number; picking_slip: number; storage_slip: number };
type TaskHistoryRow = { id; kind; number; label; branchId; result; actor; at; href };
```

## Endpoint (mock)

| Metode | Path | Izin | Catatan |
|---|---|---|---|
| GET | `/warehouse/tasks?q=&kind=&branchId=&from=&to=` | `warehouse.movement.read` | tambah filter; default hanya tugas aktif |
| GET | `/warehouse/tasks/summary` | `warehouse.movement.read` | KPI dari dokumen sumber per cabang |
| GET | `/warehouse/tasks/history?from=&to=` | `warehouse.movement.read` | riwayat 100 terbaru |
| PUT | `/warehouse/tasks/{taskId}/meta` | `warehouse.movement.write` | body `{ assignee?, priority, note? }`; 422 prioritas invalid |
| POST | `/warehouse/bon-pengambilan/{id}/approve` | `warehouse.movement.write` | body `{ lines:[{partCode, qty}], reason?, receiverName, proof?, note? }`; 422 bila qty > diminta / kurang tanpa alasan / receiverName kosong |
| POST | `/warehouse/bon-simpan/{id}/receive` | `warehouse.movement.write` | mencatat `receivedBy`/`receivedAt` otomatis |
| GET | `/warehouse/bon-simpan/{id}` | `warehouse.movement.read` | detail (PPIC boleh) |

Picking tetap memakai `POST /sales/deliveries/{id}/pick` yang sudah ada (stok keluar).

## File yang disentuh

| File | Perubahan |
|---|---|
| `mocks/warehouse-bon.mock.ts` | filter+summary+history, approve partial, receive dengan pencatat, GET bon simpan, meta |
| `mocks/erp/state.ts` | koleksi `taskMeta`; field baru pada seed bon |
| `features/warehouse/warehouse.api.ts` | tipe & hook: summary, history, meta, approve partial, get bon simpan |
| `features/warehouse/pages/WarehouseTasksPage.tsx` | tab Selesai, pencarian/filter, prioritas, aksi GR & picking |
| `features/warehouse/components/TaskDetailModal.tsx` | tampilkan prioritas/pemilik, tombol aksi kontekstual |
| `features/warehouse/components/TaskMetaDialog.tsx` (baru) | isi pemilik/prioritas/catatan |
| `features/warehouse/components/PickDialog.tsx` (baru) | ceklis item + Selesai picking (panggil endpoint pick) |
| `features/warehouse/components/ApproveBonDialog.tsx` (baru) | setujui sebagian + bukti terima |
| `features/warehouse/pages/BonSimpanPage.tsx` (baru) | detail bon simpan + Terima |
| `features/purchase/components/...` | pakai ulang `GoodsReceiptDialog` (warehouse) dari layar tugas |
| `app/router.tsx` | route `/warehouse/bon-simpan/:id` |
| `locales/{en,id}/warehouse.json` | kunci baru |

## Langkah
1. Mock: filter + summary + history + meta + approve partial + receive pencatat + GET bon simpan.
2. API client & hook.
3. UI: pencarian/filter, tab Selesai, prioritas, aksi GR/picking, dialog bon.
4. Halaman bon simpan + route.
5. i18n en/id; `pnpm check`.
6. Verifikasi di Chrome: GR dari layar tugas, picking selesai, sebagian + stok, riwayat, KPI = filter,
   PPIC 403, meta tersimpan.

## Verifikasi
Lihat "Kriteria selesai" di [spec.md](spec.md).