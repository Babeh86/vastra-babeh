/**
 * KONTRAK + CLIENT modul Manufaktur (contoh: pabrik conveyor — fabrication + assembly).
 *
 * Work order
 *   GET   /mfg/work-orders?q=&status=                       → WorkOrderSummary[]
 *   GET   /mfg/work-orders/{id}                             → WorkOrder
 *   PATCH /mfg/work-orders/{id}/status   { status }         → WorkOrder | 409 invalid_transition
 *   POST  /mfg/work-orders/{id}/kit/{lineId}/pick { qty }   → WorkOrder | 409 over_pick
 *   POST  /mfg/work-orders/{id}/operations/{opId}/start     → WorkOrder | 409 kit_incomplete
 *   POST  /mfg/work-orders/{id}/operations/{opId}/pause     → WorkOrder
 *   POST  /mfg/work-orders/{id}/operations/{opId}/report { good, reject, rejectReason? } → WorkOrder | 422
 *   POST  /mfg/work-orders/{id}/as-built { serial, checks } → WorkOrder
 * Lantai produksi
 *   GET   /mfg/machines                                     → Machine[]
 *   GET   /mfg/shopfloor                                    → ShopFloorSummary
 * Quality
 *   GET   /mfg/quality                                      → QualitySummary
 *   (GET /mfg/quality includes `rootCause`: fishbone of the top defect)
 *   POST  /mfg/quality/inspections { workOrderId, characteristic, values[] } → Inspection | 422
 * Batch & lot
 *   GET   /mfg/batches                                      → BatchSummary
 *
 * Kuantitas produksi di sini berupa hitungan unit (integer), jadi `number`.
 * Nilai uang (biaya WO, dsb.) tetap harus `Decimal` bila ditambahkan.
 */
import type {
  BomNode,
  CapacityPoint,
  ControlPoint,
  DrawingRevision,
  HourlyOutput,
  InstructionStep,
  KitLine,
  LotNode,
  Machine,
  MeasurementSpec,
  FishboneCategory,
  ParetoItem,
  RecipeLine,
  RoutingOperation,
  StateTimelineRow,
  TreeChartNode,
} from "@ozwals/ui";
import { client, toQueryString } from "@/core/api";

export type WoStatus = "planned" | "released" | "kitting" | "in_progress" | "qc" | "done";

/** Order of the WO lifecycle. Labels are i18n keys `mfg:status.<id>`. */
export const WO_STATUSES: { id: WoStatus; tone: "default" | "info" | "warning" | "success" | "danger" }[] = [
  { id: "planned", tone: "default" },
  { id: "released", tone: "info" },
  { id: "kitting", tone: "warning" },
  { id: "in_progress", tone: "info" },
  { id: "qc", tone: "warning" },
  { id: "done", tone: "success" },
];

export type WorkOrderSummary = {
  id: string;
  number: string;
  productCode: string;
  productName: string;
  type: "fabrication" | "assembly";
  qty: number;
  qtyDone: number;
  uom: string;
  status: WoStatus;
  priority: "normal" | "tinggi" | "urgent";
  dueDate: string;
  customer?: string;
  salesOrder?: string;
};

export type AsBuiltUnit = { serial: string; builtAt: string; by: string; checks: Record<string, string> };

export type WorkOrder = WorkOrderSummary & {
  operations: RoutingOperation[];
  bom: BomNode;
  kit: KitLine[];
  drawings: DrawingRevision[];
  instructions: InstructionStep[];
  asBuilt: AsBuiltUnit[];
  /** Per-operation running timer — server-owned so a reload keeps it. */
  timers: Record<string, { state: "idle" | "running" | "paused" | "done"; startedAt?: string; accumulatedSeconds: number }>;
};

export type ShopFloorSummary = {
  shiftFrom: string;
  shiftTo: string;
  oee: { availability: number; performance: number; quality: number; losses: { availability: string; performance: string; quality: string } };
  timeline: StateTimelineRow[];
  lineRate: { line: string; product: string; taktSeconds: number; hours: HourlyOutput[] };
  capacity: { workCenter: string; points: CapacityPoint[] }[];
};

export type Inspection = {
  id: string;
  workOrder: string;
  characteristic: string;
  spec: MeasurementSpec;
  values: number[];
  result: "pass" | "fail";
  inspector: string;
  at: string;
};

export type QualitySummary = {
  characteristics: { id: string; name: string; spec: MeasurementSpec; points: ControlPoint[] }[];
  defects: ParetoItem[];
  inspections: Inspection[];
  ncr: { id: string; number: string; workOrder: string; defect: string; qty: number; disposition: "rework" | "scrap" | "use_as_is" | "open"; at: string }[];
  /** Root-cause analysis (fishbone) of the top Pareto defect. Category ids are 6M (`man`, `machine`, …), labelled by the UI. */
  rootCause: { ncr: string; effect: string; categories: FishboneCategory[]; action: string };
};

export type BatchSummary = {
  recipe: { code: string; name: string; batchSize: number; uom: string; lines: RecipeLine[] };
  batchRecord: InstructionStep[];
  lots: { lot: string; item: string; qty: string; madeAt: string; expiresAt: string; status: "tersedia" | "karantina" | "ditolak" }[];
  yield: { input: number; output: number; losses: { label: string; qty: number }[]; uom: string };
  genealogy: { backward: TreeChartNode<LotNode>; forward: TreeChartNode<LotNode> };
  parameter: { name: string; unit: string; lsl: number; usl: number; points: ControlPoint[] };
};

const BASE = "/mfg";

export const listWorkOrders = (q: { q?: string; status?: string } = {}) =>
  client.get<WorkOrderSummary[]>(`${BASE}/work-orders${toQueryString({ q: q.q, filter: q.status ? { status: q.status } : {} })}`);
export const getWorkOrder = (id: string) => client.get<WorkOrder>(`${BASE}/work-orders/${id}`);
export const setWorkOrderStatus = (id: string, status: WoStatus) => client.patch<WorkOrder>(`${BASE}/work-orders/${id}/status`, { status });
export const pickKit = (id: string, lineId: string, qty: number) => client.post<WorkOrder>(`${BASE}/work-orders/${id}/kit/${lineId}/pick`, { qty });
export const startOperation = (id: string, opId: string) => client.post<WorkOrder>(`${BASE}/work-orders/${id}/operations/${opId}/start`);
export const pauseOperation = (id: string, opId: string) => client.post<WorkOrder>(`${BASE}/work-orders/${id}/operations/${opId}/pause`);
export const reportOperation = (id: string, opId: string, body: { good: number; reject: number; rejectReason?: string }) =>
  client.post<WorkOrder>(`${BASE}/work-orders/${id}/operations/${opId}/report`, body);
export const recordAsBuilt = (id: string, body: { serial: string; checks: Record<string, string> }) => client.post<WorkOrder>(`${BASE}/work-orders/${id}/as-built`, body);

export const listMachines = () => client.get<Machine[]>(`${BASE}/machines`);
export const getShopFloor = () => client.get<ShopFloorSummary>(`${BASE}/shopfloor`);
export const getQuality = () => client.get<QualitySummary>(`${BASE}/quality`);
export const createInspection = (body: { workOrderId: string; characteristicId: string; values: number[] }) => client.post<Inspection>(`${BASE}/quality/inspections`, body);
export const getBatches = () => client.get<BatchSummary>(`${BASE}/batches`);
