/**
 * @floorplan P-06 — Analytical report: a measure over a dimension.
 * @reference /design/floorplans/analytical-report
 *
 * Production — status mesin & kendala di lantai pabrik.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Wrench } from "@phosphor-icons/react";
import {
  Button,
  DataTable,
  DateValue,
  Input,
  PageShell,
  Status,
  Surface,
  type DataTableColumn,
} from "@ozwals/ui";
import { FormModal, LoadingState } from "@ozwals/platform-ui";
import { useMachineAction, useMachineStatuses, type MachineStatus } from "../production.api";
import { useProductionLabels } from "../lib";

export function ProductionMachinesPage() {
  const { t } = useTranslation("production");
  const labels = useProductionLabels();
  const query = useMachineStatuses();
  const action = useMachineAction();
  const [reporting, setReporting] = useState<MachineStatus | null>(null);
  const [reason, setReason] = useState("");

  const columns: DataTableColumn<MachineStatus>[] = [
    {
      id: "name",
      header: t("machine.name"),
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: "state",
      header: t("machine.state"),
      cell: ({ row }) => <Status status={labels.machine(row.original.state)} />,
    },
    {
      id: "work",
      header: t("machine.work"),
      cell: ({ row }) =>
        row.original.woNumber ? (
          <span>
            {row.original.woNumber} · {row.original.operationName}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "reason",
      header: t("machine.reason"),
      cell: ({ row }) =>
        row.original.downtimeReason ?? <span className="text-muted-foreground">—</span>,
    },
    {
      id: "since",
      header: t("machine.since"),
      cell: ({ row }) =>
        row.original.since ? (
          <DateValue value={row.original.since} kind="instant" relative />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) =>
        row.original.state === "down" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={action.isPending}
            onClick={() =>
              action.mutate(
                { id: row.original.id, action: "resume" },
                { onSuccess: () => toast.success(t("machine.resumed")) },
              )
            }
          >
            {t("machine.resume")}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={action.isPending}
            onClick={() => {
              setReporting(row.original);
              setReason("");
            }}
          >
            {t("machine.report")}
          </Button>
        ),
    },
  ];

  return (
    <PageShell
      title={t("machine.title")}
      cards={[
        {
          label: t("machine.cards.running"),
          value: String((query.data ?? []).filter((m) => m.state === "running").length),
          icon: Wrench,
          tone: "success",
        },
        {
          label: t("machine.cards.idle"),
          value: String((query.data ?? []).filter((m) => m.state === "idle").length),
          icon: Wrench,
        },
        {
          label: t("machine.cards.down"),
          value: String((query.data ?? []).filter((m) => m.state === "down").length),
          icon: Wrench,
          tone: "danger",
        },
      ]}
    >
      <Surface padding="none">
        {query.isPending ? (
          <LoadingState variant="table" />
        ) : (
          <DataTable
            columns={columns}
            data={query.data ?? []}
            getRowId={(row) => row.id}
            bordered={false}
            labels={{
              noRecordsTitle: t("machine.empty"),
              noRecordsDescription: t("machine.emptyHint"),
            }}
          />
        )}
      </Surface>

      <FormModal
        open={reporting !== null}
        onOpenChange={(open) => !open && setReporting(null)}
        title={t("machine.reportTitle", { name: reporting?.name ?? "" })}
        submitLabel={t("machine.report")}
        isSubmitting={action.isPending}
        onSubmit={() =>
          reporting &&
          action.mutate(
            { id: reporting.id, action: "downtime", reason },
            {
              onSuccess: () => {
                toast.success(t("machine.reported"));
                setReporting(null);
              },
            },
          )
        }
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("machine.reason")}</span>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("machine.reasonPlaceholder")}
          />
        </label>
      </FormModal>
    </PageShell>
  );
}
