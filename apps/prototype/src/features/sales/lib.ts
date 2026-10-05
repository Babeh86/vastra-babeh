import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { customerQueries, useMe } from "@/features/master/master.api";
import type { PriceRequestStatus, QuotationStatus } from "./sales.api";

const TONE: Record<QuotationStatus, StatusDescriptor["tone"]> = {
  draft: "neutral",
  waiting_approval: "warning",
  created: "info",
  negotiation: "info",
  won: "success",
  lost: "danger",
};
const PR_TONE: Record<PriceRequestStatus, StatusDescriptor["tone"]> = { estimation_on_process: "warning", estimated: "success", quoted: "neutral" };

export function useSalesLabels() {
  const { t } = useTranslation("sales");
  return useMemo(
    () => ({
      status: (s: QuotationStatus): StatusDescriptor => ({ id: s, label: t(`status.${s}`), tone: TONE[s] }),
      prStatus: (s: PriceRequestStatus): StatusDescriptor => ({ id: s, label: t(`priceRequest.status.${s}`), tone: PR_TONE[s] }),
    }),
    [t],
  );
}

/** Peran penjualan user: Sales biasa, Sales Manager (approve), Superadmin. */
export function useSalesRole() {
  const me = useMe().data;
  const canWrite = useHasPermission("sales.quotation.write");
  const canApprove = useHasPermission("sales.quotation.approve");
  return { me, canWrite, canApprove, isSuperadmin: me?.isSuperadmin ?? false };
}

export function useCustomers() {
  const rows = customerQueries.useLookup().data?.rows;
  return useMemo(() => {
    const list = rows ?? [];
    return { list, byId: new Map(list.map((c) => [c.id, c])), nameOf: (id: string) => list.find((c) => c.id === id)?.name ?? "—" };
  }, [rows]);
}
