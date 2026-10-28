/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * PPIC — Work Order per sub-assembly, dari jadwal ke Production.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { CalendarCheck, Factory, Package, Play } from "@phosphor-icons/react";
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
  usePpicSummary,
  useReleaseWorkOrder,
  useRescheduleWorkOrder,
  useWorkOrders,
  type WorkOrder,
  type WorkOrderStatus,
} from "../ppic.api";
import { usePpicLabels } from "../lib";
import { RescheduleDialog } from "../components/RescheduleDialog";
import { BonDialog } from "../components/BonDialog";
import { useSchedule } from "../ppic.api";

type Tab = "all" | WorkOrderStatus;

export function PpicWorkOrdersPage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const labels = usePpicLabels();
  const canWrite = useHasPermission("ppic.workorder.write");
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const query = useWorkOrders({
    q: search,
    filter: { status: tab === "all" ? "" : tab },
    sort: [{ field: "number", direction: "asc" }],
  });
  const summary = usePpicSummary().data;
  const totalCount = summary ? Object.values(summary.workOrderStatusCounts).reduce((a, b) => a + b, 0) : undefined;
  const release = useReleaseWorkOrder();
  const reschedule = useRescheduleWorkOrder();
  const calendar = useSchedule().data?.calendar;
  const [rescheduling, setRescheduling] = useState<WorkOrder | null>(null);
  const [bonWo, setBonWo] = useState<string | null>(null);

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
                  onClick={(e) => {
                    e.stopPropagation();
                    setBonWo(w.id);
                  }}
                >
                  <Package /> {t("wo.requestMaterials")}
                </Button>
              ) : null}
              {canWrite && w.status !== "closed" && w.status !== "done" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRescheduling(w);
                  }}
                >
                  <CalendarCheck /> {t("reschedule.button")}
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [t, labels, canWrite, release],
  );

  return (
    <PageShell
      title={t("wo.title")}
      cards={[
        {
          label: t("wo.cards.created"),
          value: String(summary?.workOrderStatusCounts.created ?? "—"),
          icon: Factory,
          onClick: () => setTab(tab === "created" ? "all" : "created"),
          active: tab === "created",
        },
        {
          label: t("wo.cards.released"),
          value: String(summary?.workOrderStatusCounts.released ?? "—"),
          icon: Play,
          tone: "info",
          onClick: () => setTab(tab === "released" ? "all" : "released"),
          active: tab === "released",
        },
        {
          label: t("wo.cards.running"),
          value: String(summary?.workOrderStatusCounts.in_progress ?? "—"),
          icon: Factory,
          tone: "warning",
          onClick: () => setTab(tab === "in_progress" ? "all" : "in_progress"),
          active: tab === "in_progress",
        },
        {
          label: t("wo.cards.done"),
          value: String(summary?.workOrderStatusCounts.done ?? "—"),
          icon: Factory,
          tone: "success",
          onClick: () => setTab(tab === "done" ? "all" : "done"),
          active: tab === "done",
        },
      ]}
      tabs={[{ id: "all", label: t("tabs.all"), count: totalCount }, ...WORK_ORDER_STATUSES.map((s) => ({ id: s, label: t(`woStatus.${s}`), count: summary?.workOrderStatusCounts[s] }))]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/ppic/work-orders/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("wo.empty"), noRecordsDescription: t("wo.emptyHint") }}
      />
      <BonDialog woId={bonWo} open={!!bonWo} onClose={() => setBonWo(null)} />
      <RescheduleDialog
        wo={rescheduling}
        calendar={calendar}
        open={!!rescheduling}
        onClose={() => setRescheduling(null)}
        pending={reschedule.isPending}
        error={reschedule.error}
        onSubmit={(body) =>
          reschedule.mutate(
            { id: rescheduling!.id, body },
            {
              onSuccess: (r) => {
                toast.success(t("reschedule.saved", { number: r.number }));
                setRescheduling(null);
              },
            },
          )
        }
      />
    </PageShell>
  );
}
