import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { customerQueries, useMe } from "@/features/master/master.api";
import type { PriceRequestStatus, QuotationStatus } from "./sales.api";
import type { DeliveryStatus, OrderStatus, ReturnStatus, SalesOrder } from "./orders.api";

const TONE: Record<QuotationStatus, StatusDescriptor["tone"]> = {
  draft: "neutral",
  waiting_approval: "warning",
  created: "info",
  negotiation: "info",
  won: "success",
  lost: "danger",
};
const PR_TONE: Record<PriceRequestStatus, StatusDescriptor["tone"]> = { requested: "neutral", on_process: "warning", waiting_approval: "warning", estimated: "success", quoted: "info" };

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

// ── 005: SO, surat jalan, retur ─────────────────────────────────────────────
const ORDER_TONE: Record<OrderStatus, StatusDescriptor["tone"]> = { open: "warning", confirmed: "info", in_ppic: "info", ready: "warning", partially_delivered: "info", delivered: "success", cancelled: "neutral" };
const DELIVERY_TONE: Record<DeliveryStatus, StatusDescriptor["tone"]> = { waiting: "neutral", picking: "warning", in_transit: "info", received: "success", returned: "danger", cancelled: "neutral" };
const RETURN_TONE: Record<ReturnStatus, StatusDescriptor["tone"]> = { submitted: "warning", received: "success", cancelled: "neutral" };

export function useOrderLabels() {
  const { t } = useTranslation("sales");
  return useMemo(
    () => ({
      order: (s: OrderStatus): StatusDescriptor => ({ id: s, label: t(`order.status.${s}`), tone: ORDER_TONE[s] }),
      delivery: (s: DeliveryStatus): StatusDescriptor => ({ id: s, label: t(`delivery.status.${s}`), tone: DELIVERY_TONE[s] }),
      ret: (s: ReturnStatus): StatusDescriptor => ({ id: s, label: t(`return.status.${s}`), tone: RETURN_TONE[s] }),
    }),
    [t],
  );
}

/** Siapa yang boleh apa di alur pengiriman (tombol saja — server tetap menolak). */
export function useDeliveryRole() {
  const me = useMe().data;
  const salesWrite = useHasPermission("sales.delivery.write");
  const orderWrite = useHasPermission("sales.order.write");
  const returnWrite = useHasPermission("sales.return.write");
  const warehouse = useHasPermission("warehouse.movement.write");
  const isSuperadmin = me?.isSuperadmin ?? false;
  return {
    me,
    salesWrite,
    orderWrite,
    returnWrite,
    isSuperadmin,
    /** Gudang cabang ini (atau Superadmin). */
    warehouseOf: (branchId: string) => isSuperadmin || (warehouse && me?.branchId === branchId),
  };
}

/** Qty fisik diterima vs dipesan (jasa tidak dihitung). */
export function deliveryProgress(so: SalesOrder) {
  const physical = so.lines.filter((l) => l.type !== "service");
  return {
    ordered: String(physical.reduce((a, l) => a + Number(l.qty), 0)),
    received: String(physical.reduce((a, l) => a + Math.min(Number(l.received), Number(l.qty)), 0)),
  };
}

