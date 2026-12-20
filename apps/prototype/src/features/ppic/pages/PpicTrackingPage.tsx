/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * PPIC — Tracking produksi per Work Order: progres aktual per operasi, material keluar, dan
 * ringkasan qty baik/reject. Datang dari Production (008) sehingga angkanya aktual, bukan rencana.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarCheck, CheckCircle, Clock, XCircle } from "@phosphor-icons/react";
import { ActivityTrail, Badge, Button, Code, DateValue, PageLayout, ProgressCell, Section, Status } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useFormatters } from "@ozwals/utils";
import { useRescheduleWorkOrder, useSchedule, useWoProgress, type WoProgressOp } from "../ppic.api";
import { usePpicLabels } from "../lib";
import { RescheduleDialog } from "../components/RescheduleDialog";
import { useHasPermission } from "@ozwals/auth";
import { toast } from "sonner";

const OP_TONE: Record<WoProgressOp["status"], "neutral" | "info" | "warning" | "success"> = {
  pending: "neutral",
  running: "info",
  paused: "warning",
  done: "success",
};

export function PpicTrackingPage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const { id } = useParams();
  const labels = usePpicLabels();
  const { formatDate, formatTime } = useFormatters();
  const query = useWoProgress(id);
  const canWrite = useHasPermission("ppic.workorder.write");
  const reschedule = useRescheduleWorkOrder();
  const calendar = useSchedule().data?.calendar;
  const [openReschedule, setOpenReschedule] = useState(false);
  const data = query.data;

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !data) return <ErrorState title={t("tracking.notFound")} description={query.error?.message} />;

  const doneOps = data.operations.filter((o) => o.status === "done").length;
  const rejectPct = Number(data.qtyGood) + Number(data.qtyReject) > 0 ? (Number(data.qtyReject) / (Number(data.qtyGood) + Number(data.qtyReject))) * 100 : 0;

  return (
    <PageLayout
      title={data.wo.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={labels.workOrder(data.wo.status)} />
          {canWrite && data.wo.status !== "closed" && data.wo.status !== "done" ? (
            <Button size="sm" variant="outline" onClick={() => setOpenReschedule(true)}>
              <CalendarCheck /> {t("reschedule.button")}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => navigate("/ppic/work-orders")}>
            <ArrowLeft /> {t("detail.back")}
          </Button>
        </div>
      }
      aside={
        <div className="space-y-6">
          <Section id="summary" title={t("tracking.summary")} variant="plain">
            <dl className="space-y-2 text-sm">
              <Row label={t("tracking.qtyTarget")} value={data.qtyTarget} />
              <Row label={t("tracking.qtyGood")} value={data.qtyGood} />
              <Row label={t("tracking.qtyReject")} value={`${data.qtyReject} (${rejectPct.toFixed(1)}%)`} />
              <Row label={t("tracking.operationsDone")} value={`${doneOps} / ${data.operations.length}`} />
              <Row label={t("tracking.due")} value={formatDate(data.dueDate)} />
            </dl>
          </Section>
          <Section id="activity" title={t("aside.activity")} variant="plain">
            <ActivityTrail
              emptyLabel={t("aside.noActivity")}
              entries={data.operations
                .filter((o) => o.startedAt)
                .map((o, i) => ({ id: String(i), day: formatDate(o.startedAt!), time: formatTime(o.startedAt!), actor: o.machineName, summary: `${o.name} — ${t(`tracking.opStatus.${o.status}`)}` }))}
            />
          </Section>
        </div>
      }
    >
      <div className="space-y-6">
        <Section id="head" title={t("tracking.wo")}>
          <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <Info label={t("tracking.order")} value={data.orderNumber} />
            <Info label={t("tracking.customer")} value={data.customerName} />
            <Info label={t("tracking.product")} value={data.productName} />
            <Info label={t("tracking.subAssembly")} value={data.wo.subAssembly} />
          </div>
          <div className="mt-4 flex items-center gap-3">
            <ProgressCell value={Number(data.qtyGood)} total={Number(data.qtyTarget)} />
            <span className="text-sm text-muted-foreground">{data.percent}%</span>
          </div>
        </Section>

        <Section id="ops" title={t("tracking.operations")} flush>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("routing.seq")}</th>
                  <th className="py-2 pr-3 font-medium">{t("routing.op")}</th>
                  <th className="py-2 pr-3 font-medium">{t("routing.machine")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("tracking.qtyIn")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("tracking.qtyGood")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("tracking.qtyReject")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("routing.load")}</th>
                  <th className="py-2 pr-4 font-medium">{t("columns.status")}</th>
                </tr>
              </thead>
              <tbody>
                {data.operations.map((op) => (
                  <tr key={op.seq} className="border-t border-border">
                    <td className="px-4 py-2 tabular-nums">{op.seq}</td>
                    <td className="py-2 pr-3 font-medium">{op.name}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{op.machineName}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{op.qtyIn}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {Number(op.qtyGood) > 0 ? <span className="inline-flex items-center gap-1 text-success-on-tint"><CheckCircle weight="fill" /> {op.qtyGood}</span> : "—"}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {Number(op.qtyReject) > 0 ? <span className="inline-flex items-center gap-1 text-danger-on-tint"><XCircle weight="fill" /> {op.qtyReject}</span> : "—"}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{op.hours.toFixed(1)} {t("routing.hours")}</td>
                    <td className="py-2 pr-4">
                      <span className="inline-flex items-center gap-2">
                        <Badge variant={OP_TONE[op.status]}>{t(`tracking.opStatus.${op.status}`)}</Badge>
                        {op.startedAt ? <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock /> {formatTime(op.startedAt)}</span> : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="materials" title={t("tracking.materials")} flush>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("bom.code")}</th>
                  <th className="py-2 pr-3 font-medium">{t("bom.name")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("tracking.required")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("tracking.issued")}</th>
                </tr>
              </thead>
              <tbody>
                {data.materials.map((m) => (
                  <tr key={m.partCode} className="border-t border-border">
                    <td className="px-4 py-2"><Code value={m.partCode} /></td>
                    <td className="py-2 pr-3">{m.partName}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{m.required} {m.uom}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {Number(m.issued) > 0 ? <span className="text-success-on-tint">{m.issued} {m.uom}</span> : <span className="text-muted-foreground">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <p className="text-xs text-muted-foreground">
          {t("tracking.footer", { date: data.finishedAt ? formatDate(data.finishedAt) : formatDate(data.dueDate) })}
        </p>
        <DateValue value={data.dueDate} className="sr-only" />
      </div>
      <RescheduleDialog
        wo={data.wo}
        calendar={calendar}
        open={openReschedule}
        onClose={() => setOpenReschedule(false)}
        pending={reschedule.isPending}
        error={reschedule.error}
        onSubmit={(body) =>
          reschedule.mutate(
            { id: data.wo.id, body },
            {
              onSuccess: (r) => {
                toast.success(t("reschedule.saved", { number: r.number }));
                setOpenReschedule(false);
              },
            },
          )
        }
      />
    </PageLayout>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
