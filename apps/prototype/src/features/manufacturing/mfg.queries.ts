import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./mfg.api";

export const mfgKeys = {
  all: ["mfg"] as const,
  workOrders: (q: { q?: string; status?: string }) => ["mfg", "work-orders", q] as const,
  workOrder: (id: string) => ["mfg", "work-order", id] as const,
  machines: ["mfg", "machines"] as const,
  shopfloor: ["mfg", "shopfloor"] as const,
  quality: ["mfg", "quality"] as const,
  batches: ["mfg", "batches"] as const,
};

/** Live screens poll; the shop floor expects numbers to move without a reload. */
const LIVE = 15_000;

export const useWorkOrders = (q: { q?: string; status?: string } = {}) => useQuery({ queryKey: mfgKeys.workOrders(q), queryFn: () => api.listWorkOrders(q) });
export const useWorkOrder = (id: string | undefined) =>
  useQuery({ queryKey: mfgKeys.workOrder(id ?? ""), queryFn: () => api.getWorkOrder(id!), enabled: !!id });
export const useMachines = (live = true) => useQuery({ queryKey: mfgKeys.machines, queryFn: api.listMachines, refetchInterval: live ? LIVE : false });
export const useShopFloor = () => useQuery({ queryKey: mfgKeys.shopfloor, queryFn: api.getShopFloor, refetchInterval: LIVE });
export const useQuality = () => useQuery({ queryKey: mfgKeys.quality, queryFn: api.getQuality });
export const useBatches = () => useQuery({ queryKey: mfgKeys.batches, queryFn: api.getBatches });

/** Every WO mutation returns the updated WO; refresh lists and seed the detail cache. */
function useWoMutation<V>(fn: (v: V) => Promise<api.WorkOrder>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (wo) => {
      qc.setQueryData(mfgKeys.workOrder(wo.id), wo);
      void qc.invalidateQueries({ queryKey: ["mfg", "work-orders"] });
      void qc.invalidateQueries({ queryKey: mfgKeys.machines });
    },
  });
}

export const useSetStatus = () => useWoMutation((v: { id: string; status: api.WoStatus }) => api.setWorkOrderStatus(v.id, v.status));
export const usePickKit = () => useWoMutation((v: { id: string; lineId: string; qty: number }) => api.pickKit(v.id, v.lineId, v.qty));
export const useStartOp = () => useWoMutation((v: { id: string; opId: string }) => api.startOperation(v.id, v.opId));
export const usePauseOp = () => useWoMutation((v: { id: string; opId: string }) => api.pauseOperation(v.id, v.opId));
export const useReportOp = () =>
  useWoMutation((v: { id: string; opId: string; good: number; reject: number; rejectReason?: string }) =>
    api.reportOperation(v.id, v.opId, { good: v.good, reject: v.reject, rejectReason: v.rejectReason }),
  );
export const useAsBuilt = () => useWoMutation((v: { id: string; serial: string; checks: Record<string, string> }) => api.recordAsBuilt(v.id, v));

export const useCreateInspection = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: api.createInspection, onSuccess: () => qc.invalidateQueries({ queryKey: mfgKeys.quality }) });
};
