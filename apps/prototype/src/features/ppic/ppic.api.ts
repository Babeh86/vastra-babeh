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
  code: string;
  name: string;
  uom: string;
  qtyPer: string;
  type: "make" | "buy" | "phantom";
  scrapPct: string;
  leadTimeDays: number;
  supplierName?: string;
  onHand: string;
  reserved: string;
  shortage: string;
  poLatest: string | null;
};

export type RoutingOp = {
  id: string;
  seq: number;
  name: string;
  machineName: string;
  setupMin: string;
  runMinPerUnit: string;
  operators: number;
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
  fromLibrary: boolean;
  bom: BomLine[];
  routing: RoutingOp[];
  shortageCount: number;
};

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

export type PpicSummary = {
  openRequests: number;
  bomPending: number;
  mrpShortages: number;
  releasedWorkOrders: number;
  overdue: number;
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
export const getSchedule = () => client.get<{ machines: MachineLoad[] }>("/ppic/schedule");
export const useSchedule = () => useQuery({ queryKey: ["ppic", "schedule"], queryFn: getSchedule });
