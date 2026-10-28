/** Label & status Accounting → descriptor untuk `<Status>`. */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import type { InvoiceStatus, PayableStatus, ReimbursementStatus } from "./accounting.api";

const INV_TONE: Record<InvoiceStatus, StatusDescriptor["tone"]> = {
  draft: "neutral",
  sent: "info",
  partial: "warning",
  paid: "success",
  overdue: "danger",
  void: "neutral",
};
const AP_TONE: Record<PayableStatus, StatusDescriptor["tone"]> = {
  awaiting_invoice: "warning",
  draft: "neutral",
  posted: "info",
  partial: "warning",
  paid: "success",
  overdue: "danger",
  void: "neutral",
};
const RB_TONE: Record<ReimbursementStatus, StatusDescriptor["tone"]> = {
  submitted: "warning",
  approved: "info",
  paid: "success",
  rejected: "danger",
};

export function useAccountingLabels() {
  const { t } = useTranslation("accounting");
  return useMemo(
    () => ({
      invoice: (s: InvoiceStatus): StatusDescriptor => ({
        id: s,
        label: t(`invoiceStatus.${s}`),
        tone: INV_TONE[s],
      }),
      payable: (s: PayableStatus): StatusDescriptor => ({
        id: s,
        label: t(`payableStatus.${s}`),
        tone: AP_TONE[s],
      }),
      reimbursement: (s: ReimbursementStatus): StatusDescriptor => ({
        id: s,
        label: t(`reimbStatus.${s}`),
        tone: RB_TONE[s],
      }),
      aging: (b: string): string => t(`aging.${b}`),
    }),
    [t],
  );
}
