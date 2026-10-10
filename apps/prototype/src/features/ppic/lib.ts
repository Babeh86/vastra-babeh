/** Label & status PPIC → descriptor untuk `<Status>`. */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import type { OrderRequestStatus, WorkOrderStatus } from "./ppic.api";

const REQUEST_TONE: Record<OrderRequestStatus, StatusDescriptor["tone"]> = {
  new: "neutral",
  bom: "info",
  mrp: "warning",
  ready: "success",
  in_production: "info",
  done: "success",
};

const WO_TONE: Record<WorkOrderStatus, StatusDescriptor["tone"]> = {
  created: "neutral",
  released: "info",
  in_progress: "warning",
  done: "success",
  closed: "neutral",
};

export function usePpicLabels() {
  const { t } = useTranslation("ppic");
  return useMemo(
    () => ({
      request: (s: OrderRequestStatus): StatusDescriptor => ({
        id: s,
        label: t(`requestStatus.${s}`),
        tone: REQUEST_TONE[s],
      }),
      workOrder: (s: WorkOrderStatus): StatusDescriptor => ({
        id: s,
        label: t(`woStatus.${s}`),
        tone: WO_TONE[s],
      }),
    }),
    [t],
  );
}
