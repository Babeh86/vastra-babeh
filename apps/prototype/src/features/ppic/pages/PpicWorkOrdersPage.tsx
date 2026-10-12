/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * PPIC — Work Order per sub-assembly, dari jadwal ke Production.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Factory, Package, Play } from "@phosphor-icons/react";
import {
  Button,
  Code,
  DataTable,
  DateValue,
  PageShell,
  ProgressCell,
  Status,
  type DataTableColumn,
} from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import {
  WORK_ORDER_STATUSES,
  useReleaseWorkOrder,
  useRequestWorkOrderMaterials,
  useWorkOrders,
  type WorkOrder,
  type WorkOrderStatus,
} from "../ppic.api";
import { usePpicLabels } from "../lib";

const selectClass =
  "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

export function PpicWorkOrdersPage() {
  const { t } = useTranslation("ppic");
  const labels = usePpicLabels();
  const canWrite = useHasPermission("ppic.workorder.write");
  const [status, setStatus] = useState<"" | WorkOrderStatus>("");
  const [search, setSearch] = useState("");
  const query = useWorkOrders({
    q: search,
    filter: { status },
    sort: [{ field: "number", direction: "asc" }],
  });
  const release = useReleaseWorkOrder();
  const requestMaterials = useRequestWorkOrderMaterials();

  const columns = useMemo<DataTableColumn<WorkOrder>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => <Code value={row.original.number} />,
      },
      {
        id: "sub",
        header: t("wo.subAssembly"),
        cell: ({ row }) => <span className="font-medium">{row.original.subAssembly}</span>,
      },
      { id: "machine", header: t("wo.machine"), cell: ({ row }) => row.original.machineName },
      {
        id: "progress",
        header: t("wo.progress"),
        cell: ({ row }) => (
          <ProgressCell value={Number(row.original.qtyDone)} total={Number(row.original.qty)} />
        ),
      },
      {
        id: "start",
        header: t("wo.planStart"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => <DateValue value={row.original.planStart} />,
      },
      {
        id: "finish",
        header: t("wo.planFinish"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => <DateValue value={row.original.planFinish} />,
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.workOrder(row.original.status)} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const w = row.original;
          return (
            <div className="flex justify-end gap-2">
              {canWrite && w.status === "created" ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={release.isPending}
                  onClick={(e) => {
                    e.stopPropagation();
                    release.mutate(w.id, { onSuccess: () => toast.success(t("wo.released")) });
                  }}
                >
                  <Play /> {t("wo.release")}
                </Button>
              ) : null}
              {canWrite && w.status !== "closed" && w.status !== "done" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={requestMaterials.isPending}
                  onClick={(e) => {
                    e.stopPropagation();
                    requestMaterials.mutate(w.id, {
                      onSuccess: () => toast.success(t("wo.materialsRequested")),
                      onError: () => toast.error(t("wo.materialsExists")),
                    });
                  }}
                >
                  <Package /> {t("wo.requestMaterials")}
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [t, labels, canWrite, release, requestMaterials],
  );

  return (
    <PageShell
      title={t("wo.title")}
      cards={[
        {
          label: t("wo.cards.created"),
          value: String(query.data?.rows.filter((w) => w.status === "created").length ?? "—"),
          icon: Factory,
          onClick: () => setStatus("created"),
        },
        {
          label: t("wo.cards.released"),
          value: String(query.data?.rows.filter((w) => w.status === "released").length ?? "—"),
          icon: Play,
          tone: "info",
          onClick: () => setStatus("released"),
        },
        {
          label: t("wo.cards.running"),
          value: String(query.data?.rows.filter((w) => w.status === "in_progress").length ?? "—"),
          icon: Factory,
          tone: "warning",
          onClick: () => setStatus("in_progress"),
        },
        {
          label: t("wo.cards.done"),
          value: String(query.data?.rows.filter((w) => w.status === "done").length ?? "—"),
          icon: Factory,
          tone: "success",
          onClick: () => setStatus("done"),
        },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
      filterBar={
        <select
          aria-label={t("columns.status")}
          value={status}
          onChange={(e) => setStatus(e.target.value as "" | WorkOrderStatus)}
          className={selectClass}
        >
          <option value="">{t("filter.allStatuses")}</option>
          {WORK_ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`woStatus.${s}`)}
            </option>
          ))}
        </select>
      }
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("wo.empty"), noRecordsDescription: t("wo.emptyHint") }}
      />
    </PageShell>
  );
}
