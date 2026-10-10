/**
 * @floorplan P-06 — Analytical report: a measure over a dimension.
 * @reference /design/floorplans/analytical-report
 *
 * PPIC — Jadwal & beban mesin: load per workstation vs kapasitas tersedia.
 * Overload (>100%) diberi peringatan; target sehat 80–85%.
 */
import { useTranslation } from "react-i18next";
import { Gauge } from "@phosphor-icons/react";
import { DataTable, PageShell, Qty, type DataTableColumn } from "@ozwals/ui";
import { useSchedule, type MachineLoad } from "../ppic.api";

export function PpicSchedulePage() {
  const { t } = useTranslation("ppic");
  const query = useSchedule();
  const rows = query.data?.machines ?? [];
  const overloaded = rows.filter((m) => m.overload).length;

  const columns: DataTableColumn<MachineLoad>[] = [
    {
      id: "name",
      header: t("schedule.machine"),
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: "load",
      header: t("schedule.load"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.loadHours} uom={t("schedule.hours")} />,
    },
    {
      id: "capacity",
      header: t("schedule.capacity"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.capacityHours} uom={t("schedule.hours")} />,
    },
    {
      id: "pct",
      header: t("schedule.loadPct"),
      meta: { align: "end" },
      cell: ({ row }) => (
        <span
          className={
            row.original.overload
              ? "font-medium text-danger"
              : Number(row.original.loadPct) >= 80
                ? "text-warning"
                : "text-success"
          }
        >
          {row.original.loadPct}%
        </span>
      ),
    },
    {
      id: "state",
      header: t("schedule.state"),
      cell: ({ row }) =>
        row.original.overload ? (
          <span className="text-danger">{t("schedule.overloaded")}</span>
        ) : Number(row.original.loadPct) < 60 ? (
          <span className="text-muted-foreground">{t("schedule.underused")}</span>
        ) : (
          <span className="text-success">{t("schedule.healthy")}</span>
        ),
    },
  ];

  return (
    <PageShell
      title={t("schedule.title")}
      cards={[
        { label: t("schedule.cards.machines"), value: String(rows.length), icon: Gauge },
        {
          label: t("schedule.cards.overloaded"),
          value: String(overloaded),
          icon: Gauge,
          tone: overloaded ? "danger" : "success",
        },
        {
          label: t("schedule.cards.target"),
          value: t("schedule.targetRange"),
          icon: Gauge,
          tone: "info",
        },
      ]}
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        bordered={false}
        labels={{
          noRecordsTitle: t("schedule.empty"),
          noRecordsDescription: t("schedule.emptyHint"),
        }}
      />
    </PageShell>
  );
}
