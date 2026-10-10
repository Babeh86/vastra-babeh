/** Label & status Purchase → descriptor untuk `<Status>`. */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import type { PoStatus, RequestStatus } from "./purchase.api";

const REQ_TONE: Record<RequestStatus, StatusDescriptor["tone"]> = {
  waiting: "neutral",
  on_process: "info",
  negotiation: "warning",
  done: "success",
};
const PO_TONE: Record<PoStatus, StatusDescriptor["tone"]> = {
  created: "neutral",
  waiting_approval: "warning",
  approved: "info",
  sent: "info",
  partial: "warning",
  received: "success",
  closed: "success",
};

export function usePurchaseLabels() {
  const { t } = useTranslation("purchase");
  return useMemo(
    () => ({
      request: (s: RequestStatus): StatusDescriptor => ({
        id: s,
        label: t(`requestStatus.${s}`),
        tone: REQ_TONE[s],
      }),
      po: (s: PoStatus): StatusDescriptor => ({
        id: s,
        label: t(`poStatus.${s}`),
        tone: PO_TONE[s],
      }),
    }),
    [t],
  );
}
