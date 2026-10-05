import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import type { PriceRequestStatus } from "./engineering.api";

const TONE: Record<PriceRequestStatus, StatusDescriptor["tone"]> = {
  requested: "neutral",
  on_process: "warning",
  waiting_approval: "warning",
  estimated: "success",
  quoted: "info",
};

export function useEstimateLabels() {
  const { t } = useTranslation("engineering");
  return useMemo(() => ({ status: (s: PriceRequestStatus): StatusDescriptor => ({ id: s, label: t(`status.${s}`), tone: TONE[s] }) }), [t]);
}

export function useEngineeringRole() {
  return { canWrite: useHasPermission("engineering.estimate.write"), canApprove: useHasPermission("engineering.estimate.approve") };
}
