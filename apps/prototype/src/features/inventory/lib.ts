import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import { branchQueries, referenceQueries, useMe } from "@/features/master/master.api";
import type { MovementType, Store } from "./inventory.api";

/** Nada badge per jenis mutasi: masuk hijau, keluar biru, koreksi kuning. */
const TYPE_TONE: Record<MovementType, StatusDescriptor["tone"]> = {
  OPENING: "neutral",
  PURCHASE_IN: "success",
  RETURN_IN: "warning",
  PROD_RECEIPT: "success",
  TRANSFER_IN: "success",
  MANUAL_IN: "success",
  SALES_OUT: "info",
  PROD_ISSUE: "info",
  TRANSFER_OUT: "info",
  MANUAL_OUT: "info",
  SCRAP: "danger",
  ADJUST: "warning",
};

export function useInventoryLabels() {
  const { t } = useTranslation("inventory");
  return useMemo(
    () => ({
      type: (type: MovementType): StatusDescriptor => ({ id: type, label: t(`types.${type}`), tone: TYPE_TONE[type] }),
      store: (store: Store) => t(`stores.${store}`),
    }),
    [t],
  );
}

/** Data rujukan yang dipakai hampir semua layar gudang: cabang, satuan, kategori, user. */
export function useWarehouseRefs() {
  const me = useMe().data;
  const branchRows = branchQueries.useLookup().data?.rows;
  const uomRows = referenceQueries.uom.useLookup().data?.rows;
  const categoryRows = referenceQueries.categories.useLookup().data?.rows;
  return useMemo(() => {
    const branches = [...(branchRows ?? [])].sort((a, b) => Number(b.isProduction) - Number(a.isProduction) || a.code.localeCompare(b.code));
    const branchName = (id: string | undefined | null) => branches.find((b) => b.id === id)?.name ?? "—";
    const uomCode = (id: string | undefined) => uomRows?.find((u) => u.id === id)?.code ?? "";
    const categoryName = (id: string | undefined) => categoryRows?.find((c) => c.id === id)?.name ?? "—";
    return {
      me,
      myBranchId: me?.branchId ?? null,
      isSuperadmin: me?.isSuperadmin ?? false,
      branches,
      branchName,
      uomCode,
      categories: categoryRows ?? [],
      categoryName,
    };
  }, [me, branchRows, uomRows, categoryRows]);
}
