/**
 * KONTRAK + CLIENT Dashboard, Notifikasi & Audit (011).
 *
 *   GET  /dashboard/summary                 → { kpis, series }   (disesuaikan peran)
 *   GET  /dashboard/queues                  → Queue[]            (untuk lonceng)
 *   GET  /dashboard/notifications           → Notification[]
 *   POST /dashboard/notifications/read      { id? } → 204        (tandai dibaca)
 *   GET  /dashboard/approvals               → Approval[]
 *   GET  /dashboard/audit?document=&q=      → AuditEntry[]
 *
 * Dashboard hanya membaca data modul lain; tidak menulis dokumen.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/core/api";

export type KpiFormat = "money" | "number" | "percent";
export type KpiTone = "neutral" | "info" | "success" | "warning" | "danger";

export type DashboardKpi = {
  id: string;
  value: string;
  format: KpiFormat;
  tone?: KpiTone;
  href?: string;
};
/** Chart point for a line series — a plain magnitude, not a money field. */
export type SeriesPoint = { label: string; valueCount: number };
export type DashboardSeries = { id: string; points: SeriesPoint[] };
export type DashboardData = { kpis: DashboardKpi[]; series: DashboardSeries[] };

export type Queue = {
  id: string;
  count: number;
  tone: "info" | "warning" | "danger";
  href: string;
};
export type NotificationKind =
  "approval" | "stock_min" | "due_soon" | "transfer" | "machine_down" | "po_late";
export type Notification = {
  id: string;
  kind: NotificationKind;
  ref: string;
  at: string;
  read: boolean;
  tone: "info" | "warning" | "danger";
  href: string;
};
export type Approval = {
  id: string;
  kind: string;
  docNumber: string;
  requester: string;
  at: string;
  amount?: string;
  href: string;
};
export type AuditEntry = {
  id: string;
  at: string;
  actor: string;
  action: string;
  document: string;
  from?: string;
  to?: string;
};

export const getDashboard = () => client.get<DashboardData>("/dashboard/summary");
export const useDashboard = () =>
  useQuery({ queryKey: ["dashboard", "summary"], queryFn: getDashboard });

export const getQueues = () => client.get<Queue[]>("/dashboard/queues");
export const useQueues = () => useQuery({ queryKey: ["dashboard", "queues"], queryFn: getQueues });

export const getNotifications = () => client.get<Notification[]>("/dashboard/notifications");
export const useNotifications = () =>
  useQuery({ queryKey: ["dashboard", "notifications"], queryFn: getNotifications });

export const getApprovals = () => client.get<Approval[]>("/dashboard/approvals");
export const useApprovals = () =>
  useQuery({ queryKey: ["dashboard", "approvals"], queryFn: getApprovals });

export const getAudit = (q = "") =>
  client.get<AuditEntry[]>(`/dashboard/audit${q ? `?q=${encodeURIComponent(q)}` : ""}`);
export const useAudit = (q = "") =>
  useQuery({ queryKey: ["dashboard", "audit", q], queryFn: () => getAudit(q) });

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) =>
      client.post<void>("/dashboard/notifications/read", id ? { id } : {}),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["dashboard", "notifications"] }),
  });
}
