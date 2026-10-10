/**
 * KONTRAK + CLIENT Production (008).
 *
 *   GET  /production/summary                 → { running, stopped, todayTarget, todayActual }
 *   GET  /production/work-orders?status=&q=  → ProductionWorkOrder[]
 *   GET  /production/work-orders/{id}        → ProductionWorkOrder
 *   POST /production/operations/{id}/start   { operators }            → ProductionWorkOrder
 *   POST /production/operations/{id}/pause   { reason }               → ProductionWorkOrder
 *   POST /production/operations/{id}/finish  { qtyGood, qtyReject, rejectReason? } → ProductionWorkOrder
 *   GET  /production/machines                → MachineStatus[]
 *   POST /production/machines/{id}/downtime  { reason }               → MachineStatus
 *   POST /production/machines/{id}/resume                             → MachineStatus
 *
 * Production hanya mencatat apa yang benar-benar terjadi; nilai & stok dihitung server.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client, getPage } from "@/core/api";
import type { ListQuery } from "@ozwals/types";

export const OPERATION_STATUSES = ["pending", "running", "paused", "done"] as const;
export type OperationStatus = (typeof OPERATION_STATUSES)[number];
export type WoRunStatus = "released" | "in_progress" | "done";

export type ProductionOperation = {
  id: string;
  seq: number;
  name: string;
  machineId: string;
  machineName: string;
  status: OperationStatus;
  qtyIn: string;
  qtyGood: string;
  qtyReject: string;
  operators: number;
  startedAt?: string;
};

export type ProductionWorkOrder = {
  id: string;
  number: string;
  orderNumber: string;
  customerName: string;
  subAssembly: string;
  qtyTarget: string;
  qtyGood: string;
  qtyReject: string;
  status: WoRunStatus;
  dueDate: string;
  operations: ProductionOperation[];
};

export type MachineStatus = {
  id: string;
  name: string;
  state: "running" | "idle" | "down";
  woNumber?: string;
  operationName?: string;
  downtimeReason?: string;
  since?: string;
};

export type ProductionSummary = {
  running: number;
  stopped: number;
  todayTarget: number;
  todayActual: number;
};

export const getProductionSummary = () => client.get<ProductionSummary>("/production/summary");
export const useProductionSummary = () =>
  useQuery({ queryKey: ["production", "summary"], queryFn: getProductionSummary });

export async function listProductionWorkOrders(query: ListQuery & { q?: string } = {}) {
  return getPage<ProductionWorkOrder, ProductionWorkOrder>(
    "/production/work-orders",
    query,
    (r) => r,
  );
}
export const useProductionWorkOrders = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["production", "work-orders", query],
    queryFn: () => listProductionWorkOrders(query),
    placeholderData: keepPreviousData,
  });

export const getProductionWorkOrder = (id: string) =>
  client.get<ProductionWorkOrder>(`/production/work-orders/${id}`);
export const useProductionWorkOrder = (id: string | undefined) =>
  useQuery({
    queryKey: ["production", "work-orders", "detail", id],
    queryFn: () => getProductionWorkOrder(id!),
    enabled: !!id,
  });

export const operationStart = (id: string, operators: number) =>
  client.post<ProductionWorkOrder>(`/production/operations/${id}/start`, { operators });
export const operationPause = (id: string, reason: string) =>
  client.post<ProductionWorkOrder>(`/production/operations/${id}/pause`, { reason });
export const operationFinish = (
  id: string,
  body: { qtyGood: string; qtyReject: string; rejectReason?: string },
) => client.post<ProductionWorkOrder>(`/production/operations/${id}/finish`, body);

export function useOperationAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
      payload,
    }: {
      id: string;
      action: "start" | "pause" | "finish";
      payload: Record<string, unknown>;
    }) =>
      action === "start"
        ? operationStart(id, Number(payload.operators))
        : action === "pause"
          ? operationPause(id, String(payload.reason))
          : operationFinish(
              id,
              payload as { qtyGood: string; qtyReject: string; rejectReason?: string },
            ),
    onSuccess: (data) => {
      qc.setQueryData(["production", "work-orders", "detail", data.id], data);
      void qc.invalidateQueries({ queryKey: ["production"] });
    },
  });
}

export const getMachineStatuses = () => client.get<MachineStatus[]>("/production/machines");
export const useMachineStatuses = () =>
  useQuery({ queryKey: ["production", "machines"], queryFn: getMachineStatuses });

export const machineDowntime = (id: string, reason: string) =>
  client.post<MachineStatus>(`/production/machines/${id}/downtime`, { reason });
export const machineResume = (id: string) =>
  client.post<MachineStatus>(`/production/machines/${id}/resume`, {});
export function useMachineAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
      reason,
    }: {
      id: string;
      action: "downtime" | "resume";
      reason?: string;
    }) => (action === "downtime" ? machineDowntime(id, reason ?? "") : machineResume(id)),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["production"] }),
  });
}
