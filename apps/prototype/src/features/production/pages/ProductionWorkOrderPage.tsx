/**
 * @floorplan P-07 — Terminal: one operator, one job, big targets.
 * @reference /design/floorplans/terminal
 *
 * Production — kerjakan Work Order: mulai/jeda/selesai tiap operasi, catat qty baik & reject.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle, Pause, Play } from "@phosphor-icons/react";
import {
  Button,
  DataTable,
  DateValue,
  Input,
  PageShell,
  Qty,
  Status,
  Surface,
  type DataTableColumn,
} from "@ozwals/ui";
import { ConfirmDialog, FormModal, LoadingState, ErrorState } from "@ozwals/platform-ui";
import {
  useOperationAction,
  useProductionWorkOrder,
  type ProductionOperation,
} from "../production.api";
import { useProductionLabels } from "../lib";

export function ProductionWorkOrderPage() {
  const { t } = useTranslation("production");
  const navigate = useNavigate();
  const { id } = useParams();
  const labels = useProductionLabels();
  const query = useProductionWorkOrder(id);
  const action = useOperationAction();
  const [finishing, setFinishing] = useState<ProductionOperation | null>(null);
  const [pausing, setPausing] = useState<ProductionOperation | null>(null);
  const [good, setGood] = useState("");
  const [reject, setReject] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [pauseReason, setPauseReason] = useState("");

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <ErrorState title={t("detail.notFound")} />;
  const wo = query.data;

  const run = (
    op: ProductionOperation,
    kind: "start" | "pause" | "finish",
    payload: Record<string, unknown> = {},
  ) =>
    action.mutate(
      { id: op.id, action: kind, payload },
      { onSuccess: () => toast.success(t(`detail.${kind}Done`)) },
    );

  const columns: DataTableColumn<ProductionOperation>[] = [
    {
      id: "seq",
      header: t("detail.seq"),
      meta: { align: "end" },
      cell: ({ row }) => String(row.original.seq),
    },
    {
      id: "name",
      header: t("detail.operation"),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          <span className="text-xs text-muted-foreground">{row.original.machineName}</span>
        </div>
      ),
    },
    {
      id: "in",
      header: t("detail.qtyIn"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.qtyIn} />,
    },
    {
      id: "good",
      header: t("detail.qtyGood"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.qtyGood} tone="success" />,
    },
    {
      id: "reject",
      header: t("detail.qtyReject"),
      meta: { align: "end" },
      cell: ({ row }) =>
        Number(row.original.qtyReject) > 0 ? (
          <Qty value={row.original.qtyReject} tone="danger" />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: ({ row }) => <Status status={labels.op(row.original.status)} />,
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const o = row.original;
        if (o.status === "pending")
          return (
            <Button
              size="sm"
              variant="outline"
              disabled={action.isPending}
              onClick={() => run(o, "start", { operators: o.operators })}
            >
              <Play /> {t("detail.start")}
            </Button>
          );
        if (o.status === "running")
          return (
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={action.isPending}
                onClick={() => {
                  setPausing(o);
                  setPauseReason("");
                }}
              >
                <Pause /> {t("detail.pause")}
              </Button>
              <Button
                size="sm"
                disabled={action.isPending}
                onClick={() => {
                  setFinishing(o);
                  setGood("");
                  setReject("0");
                  setRejectReason("");
                }}
              >
                <CheckCircle /> {t("detail.finish")}
              </Button>
            </div>
          );
        if (o.status === "paused")
          return (
            <Button
              size="sm"
              disabled={action.isPending}
              onClick={() => {
                setFinishing(o);
                setGood("");
                setReject("0");
                setRejectReason("");
              }}
            >
              <CheckCircle /> {t("detail.finish")}
            </Button>
          );
        return null;
      },
    },
  ];

  return (
    <PageShell
      variant="detail"
      title={wo.number}
      action={
        <Button size="sm" variant="outline" onClick={() => navigate("/production/work-orders")}>
          <ArrowLeft /> {t("detail.back")}
        </Button>
      }
      cards={[
        { label: t("detail.subAssembly"), value: wo.subAssembly },
        { label: t("detail.customer"), value: wo.customerName },
        {
          label: t("detail.qtyTarget"),
          value: <Qty value={wo.qtyTarget} align="start" weight="medium" />,
        },
        { label: t("detail.due"), value: <DateValue value={wo.dueDate} />, tone: "info" },
      ]}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 text-sm">
          <Status status={labels.wo(wo.status)} />
          <span className="text-muted-foreground">
            {t("detail.order")}: {wo.orderNumber}
          </span>
        </div>
        <Surface padding="none">
          <DataTable
            columns={columns}
            data={wo.operations}
            getRowId={(row) => row.id}
            bordered={false}
          />
        </Surface>
      </div>

      <FormModal
        open={finishing !== null}
        onOpenChange={(open) => !open && setFinishing(null)}
        title={t("detail.finishTitle", { name: finishing?.name ?? "" })}
        submitLabel={t("detail.finish")}
        isSubmitting={action.isPending}
        onSubmit={() =>
          finishing &&
          run(finishing, "finish", {
            qtyGood: good,
            qtyReject: reject,
            rejectReason: rejectReason || undefined,
          })
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{t("detail.qtyGood")}</span>
            <Input value={good} onChange={(e) => setGood(e.target.value)} inputMode="decimal" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{t("detail.qtyReject")}</span>
            <Input value={reject} onChange={(e) => setReject(e.target.value)} inputMode="decimal" />
          </label>
          {Number(reject) > 0 ? (
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="text-muted-foreground">{t("detail.rejectReason")}</span>
              <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
            </label>
          ) : null}
        </div>
      </FormModal>

      <ConfirmDialog
        open={pausing !== null}
        onOpenChange={(open) => !open && setPausing(null)}
        title={t("detail.pauseTitle", { name: pausing?.name ?? "" })}
        description={t("detail.pauseHint")}
        confirmLabel={t("detail.pause")}
        isPending={action.isPending}
        onConfirm={() =>
          pausing && run(pausing, "pause", { reason: pauseReason || t("detail.pauseDefault") })
        }
      />
    </PageShell>
  );
}
