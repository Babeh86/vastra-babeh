/**
 * KONTRAK + CLIENT PPIC (007).
 *
 *   GET  /ppic/summary                         → { orderRequests, mrpShortages, workOrders, overdue }
 *   GET  /ppic/order-requests?status=&q=       → OrderRequest[]
 *   GET  /ppic/order-requests/{id}             → OrderRequest (BOM, routing, MRP)
 *   POST /ppic/order-requests/{id}/plan        → OrderRequest (siapkan BOM dari library/estimasi)
 *   GET  /ppic/work-orders?status=&q=          → WorkOrder[]
 *   GET  /ppic/work-orders/{id}                → WorkOrder
 *   POST /ppic/work-orders/{id}/release        → WorkOrder | 409 (material belum cukup)
 *   GET  /ppic/schedule                        → { machines: MachineLoad[] }
 *
 * Rumus (referensi-ppic.md): BOM gross = net ÷ (1 − scrap%) atau net × (1 + scrap%);
 * MRP net = gross − on hand + safety stock.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client, getPage } from "@/core/api";
import type { ListQuery } from "@ozwals/types";
import type { WorkCalendar } from "@/features/settings/settings.api";

export const ORDER_REQUEST_STATUSES = [
  "new",
  "bom",
  "mrp",
  "ready",
  "in_production",
  "done",
] as const;
export type OrderRequestStatus = (typeof ORDER_REQUEST_STATUSES)[number];

export const WORK_ORDER_STATUSES = [
  "created",
  "released",
  "in_progress",
  "done",
  "closed",
] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

export type BomLine = {
  id: string;
  level: 0 | 1 | 2;
  /** Part induk (untuk level > 0). Kosong = sub-assembly buatan. */
  parentId?: string;
  /** Part master; kosong untuk sub-assembly buatan. */
  partId?: string;
  code: string;
  name: string;
  uom: string;
  /** UoM pakai + faktor ke UoM dasar (multi-UoM). */
  useUomId?: string;
  useFactor: string;
  qtyPer: string;
  type: "make" | "buy" | "phantom";
  scrapPct: string;
  leadTimeDays: number;
  supplierName?: string;
  onHand: string;
  reserved: string;
  shortage: string;
  poLatest: string | null;
  /** Basa MRP: bruto (qty × scrap), netto (kurang stok/reservasi + safety), lot (dibulatkan MOQ). */
  gross: string;
  net: string;
  safetyStock: string;
  minOrderQty: string;
  orderQty: string;
  /** Hari dari hari ini sampai `poLatest`. */
  daysToOrder: number;
};

export type RoutingOp = {
  id: string;
  seq: number;
  name: string;
  /** Work center (mesin) dari master. */
  machineId?: string;
  machineName: string;
  setupMin: string;
  runMinPerUnit: string;
  operators: number;
  /** Waktu tunggu antre & pindah — bagian lead time, bukan beban mesin. */
  queueMin: string;
  waitMin: string;
  loadHours: string;
  bottleneck: boolean;
};

export type OrderRequest = {
  id: string;
  number: string;
  soNumber: string;
  customerName: string;
  productName: string;
  qty: string;
  status: OrderRequestStatus;
  dueDate: string;
  bom: BomLine[];
  routing: RoutingOp[];
  shortageCount: number;
  /** Revisi aktif BOM & routing (R0 = awal). */
  bomRevision: number;
  routingRevision: number;
};

/** Snapshot revisi BOM/routing — revisi lama nonaktif tapi tetap tersimpan. */
export type PpicRevision = {
  id: string;
  orderRequestId: string;
  kind: "bom" | "routing";
  revision: number;
  at: string;
  by: string;
  note?: string;
  bom?: BomLine[];
  routing?: RoutingOp[];
};

export type BomBody = { lines: BomLine[]; note?: string };
export type RoutingBody = { ops: RoutingOp[]; note?: string };

export type WorkOrder = {
  id: string;
  number: string;
  orderRequestId: string;
  subAssembly: string;
  qty: string;
  qtyDone: string;
  status: WorkOrderStatus;
  machineName: string;
  planStart: string;
  planFinish: string;
  inventoryReady: boolean;
};

export type MachineLoad = {
  id: string;
  name: string;
  loadHours: string;
  capacityHours: string;
  loadPct: string;
  overload: boolean;
};

/** Jadwal produksi satu WO per operasi — dasar kalender & diagram alur. */
export type ScheduleTask = {
  woId: string;
  woNumber: string;
  orderNumber: string;
  subAssembly: string;
  customerName: string;
  machineId: string;
  machineName: string;
  opName: string;
  seq: number;
  start: string;
  end: string;
  hours: number;
  /** `pending | running | paused | done` dari Production; `none` bila belum mulai. */
  status: "pending" | "running" | "paused" | "done" | "none";
  qtyTarget: string;
  qtyGood: string;
  qtyReject: string;
};

/** Bon pengambilan bahan untuk produksi (PPIC → Gudang). */
export type PpicBonLine = { partCode: string; partName: string; qty: string; issuedQty?: string; uom?: string };
export type PpicBon = {
  id: string;
  number: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  status: "submitted" | "approved" | "rejected" | "cancelled";
  requestedBy: string;
  createdAt: string;
  lines: PpicBonLine[];
  rejectedReason?: string;
  issuedAt?: string;
  issuedBy?: string;
  cancel?: { reason: string; by: string; at: string };
  /** Retur sisa bahan terkait (hanya pada detail bon). */
  returns?: MaterialReturn[];
};

/** Retur sisa bahan dari produksi ke gudang. */
export type MaterialReturnLine = { partCode: string; partName: string; qty: string; uom?: string };
export type MaterialReturn = {
  id: string;
  number: string;
  bonId: string;
  bonNumber: string;
  woNumber: string;
  projectNumber: string;
  branchId: string;
  status: "submitted" | "received" | "cancelled";
  lines: MaterialReturnLine[];
  note?: string;
  requestedBy: string;
  receivedAt?: string;
  receivedBy?: string;
  cancel?: { reason: string; by: string; at: string };
  createdAt: string;
};

/** Pratinjau kebutuhan bahan satu WO sebelum bon dikirim ke gudang. */
export type BonPreviewLine = {
  partId?: string;
  partCode: string;
  partName: string;
  uom: string;
  /** Qty yang diminta (kebutuhan bersih dari MRP). */
  needed: string;
  /** Stok tersedia di gudang cabang. */
  available: string;
  /** Qty yang benar-benar bisa diambil sekarang. */
  pickable: string;
  /** Kekurangan yang harus dipenuhi (PO datang / pembelian). */
  shortage: string;
  /** `ready` = cukup, `partial` = sebagian, `short` = tidak ada. */
  status: "ready" | "partial" | "short";
  lastBuyPrice: string;
};

export type BonPreview = {
  woId: string;
  woNumber: string;
  orderNumber: string;
  productName: string;
  qty: string;
  dueDate: string;
  branchId: string;
  /** Bon yang sudah ada untuk WO ini (null bila belum pernah). */
  existingBon?: { id: string; number: string; status: PpicBon["status"] };
  lines: BonPreviewLine[];
  summary: { lineCount: number; ready: number; partial: number; short: number; canSubmit: boolean };
};

/** Kebutuhan material PPIC yang belum dipenuhi: kekurangan WO atau stok < minimum. */
export type MaterialNeed = {
  partId: string;
  partCode: string;
  partName: string;
  uom: string;
  onHand: string;
  minQty: string;
  /** Kekurangan MRP dari WO (0 bila tidak ada). */
  woShortage: string;
  /** Kekurangan terhadap stok minimum (0 bila cukup). */
  belowMin: string;
  /** Qty yang diusulkan dipesan = max(woShortage, belowMin). */
  suggested: string;
  lastBuyPrice: string;
  sources: string[];
};

/** Baris Inventory Control PPIC: bahan baku (`stock`) atau barang jadi (`fg`). */
export type GoodsRow = {
  partId: string;
  code: string;
  name: string;
  uom: string;
  qty: string;
  reserved: string;
  available: string;
  minQty: string;
  belowMin: boolean;
  avgPrice: string;
};

export type GoodsList = {
  raw: GoodsRow[];
  finished: GoodsRow[];
  summary: { rawBelowMin: number; finishedBelowMin: number; rawOpenOrders: number };
};

export type PpicSummary = {
  openRequests: number;
  bomPending: number;
  mrpShortages: number;
  releasedWorkOrders: number;
  overdue: number;
  /** Jumlah per status — dipakai tab filter di daftar. */
  requestStatusCounts: Record<OrderRequestStatus, number>;
  workOrderStatusCounts: Record<WorkOrderStatus, number>;
};

// ── summary ─────────────────────────────────────────────────────────────────
export const getPpicSummary = () => client.get<PpicSummary>("/ppic/summary");
export const usePpicSummary = () =>
  useQuery({ queryKey: ["ppic", "summary"], queryFn: getPpicSummary });

// ── order requests ──────────────────────────────────────────────────────────
const mapRequest = (r: OrderRequest): OrderRequest => r;
export async function listOrderRequests(query: ListQuery & { q?: string } = {}) {
  return getPage<OrderRequest, OrderRequest>(`/ppic/order-requests`, query, mapRequest);
}
export const useOrderRequests = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["ppic", "order-requests", query],
    queryFn: () => listOrderRequests(query),
    placeholderData: keepPreviousData,
  });

export const getOrderRequest = (id: string) =>
  client.get<OrderRequest>(`/ppic/order-requests/${id}`);
export const useOrderRequest = (id: string | undefined) =>
  useQuery({
    queryKey: ["ppic", "order-requests", "detail", id],
    queryFn: () => getOrderRequest(id!),
    enabled: !!id,
  });

export const planOrderRequest = (id: string) =>
  client.post<OrderRequest>(`/ppic/order-requests/${id}/plan`, {});
export function usePlanOrderRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: planOrderRequest,
    onSuccess: (data) => {
      qc.setQueryData(["ppic", "order-requests", "detail", data.id], data);
      void qc.invalidateQueries({ queryKey: ["ppic"] });
    },
  });
}

/** Jalankan MRP: gross-to-net, reservasi, safety stock, PO datang, lot sizing, lead time. */
export const runMrp = (id: string) => client.post<OrderRequest>(`/ppic/order-requests/${id}/mrp`, {});
export function useRunMrp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: runMrp,
    onSuccess: (data) => {
      qc.setQueryData(["ppic", "order-requests", "detail", data.id], data);
      void qc.invalidateQueries({ queryKey: ["ppic"] });
    },
  });
}

// ── BOM & routing (revisi sederhana) ────────────────────────────────────────
const invalidateRequest = (qc: ReturnType<typeof useQueryClient>, id: string) => {
  void qc.invalidateQueries({ queryKey: ["ppic", "order-requests", "detail", id] });
  void qc.invalidateQueries({ queryKey: ["ppic", "order-requests"] });
  void qc.invalidateQueries({ queryKey: ["ppic", "revisions", id] });
  void qc.invalidateQueries({ queryKey: ["ppic", "summary"] });
};

export const saveBom = (id: string, body: BomBody) =>
  client.put<OrderRequest>(`/ppic/order-requests/${id}/bom`, body);
export function useSaveBom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: BomBody }) => saveBom(id, body),
    onSuccess: (data) => {
      qc.setQueryData(["ppic", "order-requests", "detail", data.id], data);
      invalidateRequest(qc, data.id);
    },
  });
}

export const saveRouting = (id: string, body: RoutingBody) =>
  client.put<OrderRequest>(`/ppic/order-requests/${id}/routing`, body);
export function useSaveRouting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: RoutingBody }) => saveRouting(id, body),
    onSuccess: (data) => {
      qc.setQueryData(["ppic", "order-requests", "detail", data.id], data);
      invalidateRequest(qc, data.id);
    },
  });
}

export const getRevisions = (id: string) =>
  client.get<PpicRevision[]>(`/ppic/order-requests/${id}/revisions`);
export const useRevisions = (id: string | undefined) =>
  useQuery({
    queryKey: ["ppic", "revisions", id],
    queryFn: () => getRevisions(id!),
    enabled: !!id,
  });

// ── work orders ─────────────────────────────────────────────────────────────
export async function listWorkOrders(query: ListQuery & { q?: string } = {}) {
  return getPage<WorkOrder, WorkOrder>("/ppic/work-orders", query, (r) => r);
}
export const useWorkOrders = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["ppic", "work-orders", query],
    queryFn: () => listWorkOrders(query),
    placeholderData: keepPreviousData,
  });

export const getWorkOrder = (id: string) => client.get<WorkOrder>(`/ppic/work-orders/${id}`);
export const useWorkOrder = (id: string | undefined) =>
  useQuery({
    queryKey: ["ppic", "work-orders", "detail", id],
    queryFn: () => getWorkOrder(id!),
    enabled: !!id,
  });

export const releaseWorkOrder = (id: string) =>
  client.post<WorkOrder>(`/ppic/work-orders/${id}/release`, {});
export function useReleaseWorkOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: releaseWorkOrder,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["ppic"] }),
  });
}

/** PPIC minta Warehouse menyiapkan bahan (bon pengambilan) untuk sebuah WO. */
export const requestWorkOrderMaterials = (id: string) =>
  client.post<{ id: string }>(`/ppic/work-orders/${id}/request-materials`, {});
export function useRequestWorkOrderMaterials() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: requestWorkOrderMaterials,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ppic"] });
      void qc.invalidateQueries({ queryKey: ["warehouse"] });
    },
  });
}

// ── schedule & machine load ─────────────────────────────────────────────────
export type ScheduleCalendar = WorkCalendar & { workDaysInMonth: number; effectiveHoursPerDay: number };
export const getSchedule = () => client.get<{ machines: MachineLoad[]; calendar: ScheduleCalendar }>("/ppic/schedule");
export const useSchedule = () => useQuery({ queryKey: ["ppic", "schedule"], queryFn: getSchedule });

/** Geser tanggal Work Order; operasi mengikuti dari routing. */
export const rescheduleWorkOrder = (id: string, body: { planStart: string; planFinish: string }) =>
  client.post<WorkOrder>(`/ppic/work-orders/${id}/reschedule`, body);
export function useRescheduleWorkOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { planStart: string; planFinish: string } }) => rescheduleWorkOrder(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ppic"] });
      void qc.invalidateQueries({ queryKey: ["production"] });
    },
  });
}

/** Tugas terjadwal per operasi WO — kalender & diagram alur produksi. */
export const getScheduleTasks = () => client.get<{ tasks: ScheduleTask[] }>("/ppic/schedule/tasks");
export const useScheduleTasks = () => useQuery({ queryKey: ["ppic", "schedule", "tasks"], queryFn: getScheduleTasks });

// ── bon pengambilan bahan (PPIC → Gudang) ───────────────────────────────────
export const listBons = () => client.get<PpicBon[]>("/ppic/bons");
export const useBons = () => useQuery({ queryKey: ["ppic", "bons"], queryFn: listBons });

export const getBon = (id: string | undefined) => client.get<PpicBon>(`/ppic/bons/${id}`);
export const useBon = (id: string | undefined) =>
  useQuery({ queryKey: ["ppic", "bons", "detail", id], queryFn: () => getBon(id!), enabled: !!id });

const invalidateBon = (qc: ReturnType<typeof useQueryClient>, id?: string) => {
  if (id) void qc.invalidateQueries({ queryKey: ["ppic", "bons", "detail", id] });
  void qc.invalidateQueries({ queryKey: ["ppic", "bons"] });
  void qc.invalidateQueries({ queryKey: ["ppic", "returns"] });
  void qc.invalidateQueries({ queryKey: ["warehouse"] });
};

/** PPIC membatalkan bon selama belum disetujui gudang. */
export function useCancelBon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => client.post<PpicBon>(`/ppic/bons/${id}/cancel`, { reason }),
    onSuccess: (data) => invalidateBon(qc, data.id),
  });
}

/** Retur sisa bahan: dibuat PPIC, stok baru masuk setelah gudang menerima. */
export const listReturns = () => client.get<MaterialReturn[]>("/ppic/returns");
export const useReturns = () => useQuery({ queryKey: ["ppic", "returns"], queryFn: listReturns });
export function useCreateBonReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ bonId, lines, note }: { bonId: string; lines: { partCode: string; qty: string }[]; note?: string }) =>
      client.post<MaterialReturn>(`/ppic/bons/${bonId}/returns`, { lines, note }),
    onSuccess: (data) => invalidateBon(qc, data.bonId),
  });
}
export function useReceiveReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => client.post<MaterialReturn>(`/ppic/returns/${id}/receive`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ppic"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["warehouse"] });
    },
  });
}
export function useCancelReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => client.post<MaterialReturn>(`/ppic/returns/${id}/cancel`, { reason }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ppic"] });
      void qc.invalidateQueries({ queryKey: ["warehouse"] });
    },
  });
}
/** Pratinjau kebutuhan bahan WO — diperiksa PPIC sebelum bon dikirim ke gudang. */
export const getBonPreview = (woId: string | undefined) =>
  client.get<BonPreview>(`/ppic/work-orders/${woId}/bon-preview`);
export const useBonPreview = (woId: string | null) =>
  useQuery({
    queryKey: ["ppic", "bon-preview", woId],
    queryFn: () => getBonPreview(woId!),
    enabled: !!woId,
  });

/** Kirim bon ke gudang dengan qty yang disetujui PPIC (boleh sebagian). */
export function useCreateBon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ woId, lines }: { woId: string; lines: { partCode: string; qty: string }[] }) =>
      client.post<{ id: string }>(`/ppic/work-orders/${woId}/request-materials`, { lines }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ppic"] });
      void qc.invalidateQueries({ queryKey: ["warehouse"] });
    },
  });
}



// ── kebutuhan material → Purchase Request ───────────────────────────────────
export const getMaterialNeeds = () => client.get<MaterialNeed[]>("/ppic/material-needs");
export const useMaterialNeeds = () => useQuery({ queryKey: ["ppic", "material-needs"], queryFn: getMaterialNeeds });
/** Tingkat urgensi kebutuhan pembelian PPIC. */
export const URGENCIES = ["urgent", "medium", "standard"] as const;
export type Urgency = (typeof URGENCIES)[number];

/** Hari target kedatangan per urgensi (dipakai untuk `neededBy`). */
export const URGENCY_DAYS: Record<Urgency, number> = { urgent: 2, medium: 7, standard: 21 };

export type PurchaseRequestInput = {
  partIds?: string[];
  lines?: { partCode: string; qty: string }[];
  woNumber?: string;
  urgency?: Urgency;
};

export function useRequestPurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PurchaseRequestInput) => client.post<{ number: string }>("/ppic/purchase-requests", input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ppic"] });
      void qc.invalidateQueries({ queryKey: ["purchase"] });
    },
  });
}

// ── Inventory Control (bahan baku & barang jadi) ─────────────────────────────
export const getGoods = () => client.get<GoodsList>("/ppic/goods");
export const useGoods = () => useQuery({ queryKey: ["ppic", "goods"], queryFn: getGoods });

// ── Tracking produksi per WO ────────────────────────────────────────────────
export type WoProgressOp = {
  seq: number;
  name: string;
  machineName: string;
  status: "pending" | "running" | "paused" | "done";
  qtyIn: string;
  qtyGood: string;
  qtyReject: string;
  startedAt?: string;
  hours: number;
};
export type WoProgress = {
  wo: WorkOrder;
  orderNumber: string;
  customerName: string;
  productName: string;
  dueDate: string;
  qtyTarget: string;
  qtyGood: string;
  qtyReject: string;
  percent: number;
  startedAt?: string;
  finishedAt?: string;
  operations: WoProgressOp[];
  materials: { partCode: string; partName: string; required: string; issued: string; uom: string }[];
};
export const getWoProgress = (id: string) => client.get<WoProgress>(`/ppic/work-orders/${id}/progress`);
export const useWoProgress = (id: string | undefined) =>
  useQuery({ queryKey: ["ppic", "work-orders", id, "progress"], queryFn: () => getWoProgress(id!), enabled: !!id });
