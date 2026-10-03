import { useTranslation } from "react-i18next";
import { StatusBadge, type StatusTone } from "@ozwals/ui";
import { ApiError } from "@ozwals/api-client";
import { getFormatterConfig } from "@ozwals/utils";
import { WO_STATUSES, type WoStatus, type WorkOrderSummary } from "./mfg.api";

const STATUS_TONE: Record<WoStatus, StatusTone> = {
  planned: "neutral",
  released: "info",
  kitting: "warning",
  in_progress: "info",
  qc: "warning",
  done: "success",
};

export const nextStatus = (s: WoStatus): WoStatus | undefined => WO_STATUSES[WO_STATUSES.findIndex((x) => x.id === s) + 1]?.id;

export function WoStatusBadge({ status }: { status: WoStatus }) {
  const { t } = useTranslation("mfg");
  return <StatusBadge label={t(`status.${status}`)} tone={STATUS_TONE[status]} />;
}

export function PriorityBadge({ priority }: { priority: WorkOrderSummary["priority"] }) {
  const { t } = useTranslation("mfg");
  if (priority === "normal") return null;
  return <StatusBadge label={t(`priority.${priority}`)} tone={priority === "urgent" ? "danger" : "warning"} quiet />;
}

/** Date in the active language's format (follows the formatter config set from i18n). */
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(getFormatterConfig().locale, { day: "numeric", month: "short", year: "numeric" });
export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(getFormatterConfig().locale);

export const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);

/** Server messages are already localised (Accept-Language); fall back to a generic line. */
export const errorText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);
