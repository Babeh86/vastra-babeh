/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * Production — Work Order di lantai pabrik.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Factory, Play, WarningCircle } from "@phosphor-icons/react";
import {
  Code,
  DataTable,
  DateValue,
  PageShell,
  ProgressCell,
  Status,
  type DataTableColumn,
} from "@ozwals/ui";
import {
  useProductionSummary,
  useProductionWorkOrders,
  type ProductionWorkOrder,
} from "../production.api";
import { useProductionLabels } from "../lib";

export function ProductionWorkOrdersPage() {
  const { t } = useTranslation("production");
  const navigate = useNavigate();
  const labels = useProductionLabels();
  const [search, setSearch] = useState("");
  const summary = useProductionSummary().data;
  const query = useProductionWorkOrders({
    q: search,
    sort: [{ field: "number", direction: "asc" }],
  });

  const columns = useMemo<DataTableColumn<ProductionWorkOrder>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => <Code value={row.original.number} />,
      },
      {
        id: "sub",
        header: t("columns.subAssembly"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.subAssembly}</span>
            <span className="text-xs text-muted-foreground">{row.original.customerName}</span>
          </div>
        ),
      },
      {
        id: "progress",
        header: t("columns.progress"),
        cell: ({ row }) => (
          <ProgressCell
            value={Number(row.original.qtyGood)}
            total={Number(row.original.qtyTarget)}
          />
        ),
      },
      {
        id: "reject",
        header: t("columns.reject"),
        meta: { align: "end" },
        cell: ({ row }) =>
          Number(row.original.qtyReject) > 0 ? (
            <span className="text-danger">{row.original.qtyReject}</span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "due",
        header: t("columns.due"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => <DateValue value={row.original.dueDate} />,
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.wo(row.original.status)} />,
      },
    ],
    [t, labels],
  );

  return (
    <PageShell
      title={t("wo.title")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("wo.search")}
      cards={[
        {
          label: t("wo.cards.running"),
          value: String(summary?.running ?? "—"),
          icon: Factory,
          tone: "success",
        },
        {
          label: t("wo.cards.stopped"),
          value: String(summary?.stopped ?? "—"),
          icon: WarningCircle,
          tone: summary?.stopped ? "danger" : "neutral",
        },
        { label: t("wo.cards.target"), value: String(summary?.todayTarget ?? "—"), icon: Play },
        {
          label: t("wo.cards.actual"),
          value: String(summary?.todayActual ?? "—"),
          icon: Play,
          tone: "info",
        },
      ]}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/production/work-orders/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("wo.empty"), noRecordsDescription: t("wo.emptyHint") }}
      />
    </PageShell>
  );
}
