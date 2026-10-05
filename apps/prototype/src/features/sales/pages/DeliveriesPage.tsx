/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Surat jalan. Gudang langsung melihat tab "Picking" — tugas mengambil barang di cabangnya.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { DELIVERY_STATUSES, useDeliveries, type Delivery, type DeliveryStatus } from "../orders.api";
import { useCustomers, useOrderLabels } from "../lib";

type Tab = "all" | DeliveryStatus;

export function DeliveriesPage() {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const labels = useOrderLabels();
  const customers = useCustomers();
  const refs = useWarehouseRefs();
  const isWarehouse = useHasPermission("warehouse.movement.write") && !refs.isSuperadmin;
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (isWarehouse) setTab("picking");
  }, [isWarehouse]);
  const query = useDeliveries({ q: search, filter: { status: tab === "all" ? "" : tab }, sort: [{ field: "createdAt", direction: "desc" }] });

  const columns = useMemo<DataTableColumn<Delivery>[]>(
    () => [
      { id: "number", header: t("columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "customer",
        header: t("columns.customer"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{customers.nameOf(row.original.customerId)}</span>
            <span className="text-xs text-muted-foreground">{row.original.soNumber}</span>
          </div>
        ),
      },
      { id: "items", header: t("delivery.items"), meta: { align: "end", hideBelow: "sm" }, cell: ({ row }) => row.original.lines.length },
      { id: "branch", header: t("order.branch"), meta: { hideBelow: "md" }, cell: ({ row }) => refs.branchName(row.original.branchId) },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={labels.delivery(row.original.status)} /> },
      { id: "date", header: t("columns.date"), meta: { hideBelow: "lg" }, cell: ({ row }) => <DateValue value={row.original.createdAt} /> },
    ],
    [t, customers, labels, refs],
  );

  return (
    <PageShell
      title={t("delivery.title")}
      tabs={[{ id: "all", label: t("tabs.all") }, ...DELIVERY_STATUSES.map((s) => ({ id: s, label: t(`delivery.status.${s}`) }))]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("delivery.search")}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/sales/deliveries/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("delivery.empty"), noRecordsDescription: t("delivery.emptyHint") }}
      />
    </PageShell>
  );
}
