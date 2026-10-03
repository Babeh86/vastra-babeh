/**
 * @floorplan P-04
 * @reference /design/floorplans/object-page
 *
 * Satu work order dari rilis sampai barang jadi: alur status, routing per
 * operasi, BOM + ketersediaan, kitting, gambar teknik berrevisi, as-built per
 * nomor seri (lewat work instruction), dan label barang jadi.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ClipboardText } from "@phosphor-icons/react";
import {
  BomTree,
  Button,
  Card,
  DrawingViewer,
  KittingList,
  ProductLabel,
  RoutingFlow,
  WorkflowStepper,
  WorkInstructionRunner,
  type WorkflowStage,
} from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { WO_STATUSES, type WorkOrder } from "../mfg.api";
import { useAsBuilt, usePickKit, useSetStatus, useWorkOrder } from "../mfg.queries";
import { errorText, fmtDate, fmtDateTime, nextStatus, PriorityBadge, WoStatusBadge } from "../mfg.format";

const TABS = ["bom", "kit", "drawing", "asbuilt", "label"] as const;

function stages(wo: WorkOrder, t: TFunction): WorkflowStage[] {
  const current = WO_STATUSES.findIndex((s) => s.id === wo.status);
  return WO_STATUSES.map((s, i) => ({ id: s.id, label: t(`status.${s.id}`), state: i < current || wo.status === "done" ? "done" : i === current ? "current" : "pending" }));
}

export function WorkOrderPage() {
  const { t } = useTranslation("mfg");
  const { id } = useParams();
  const wo = useWorkOrder(id);
  const [tab, setTab] = useState<(typeof TABS)[number]>("bom");
  const [running, setRunning] = useState(false);
  const setStatus = useSetStatus();
  const pick = usePickKit();
  const asBuilt = useAsBuilt();
  const canWrite = useHasPermission("mfg.workorder.write");
  const canOperate = useHasPermission("mfg.operation.write");

  if (wo.isPending) return <LoadingState variant="page" />;
  if (wo.isError || !wo.data) return <ErrorState title={t("detail.notFound")} />;
  const w = wo.data;
  const next = nextStatus(w.status);

  return (
    <div className="space-y-5">
      <Link to="/manufacturing/work-orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft /> {t("detail.back")}
      </Link>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-muted-foreground">{w.number}</span>
              <WoStatusBadge status={w.status} />
              <PriorityBadge priority={w.priority} />
            </div>
            <h1 className="mt-1 text-2xl font-semibold">{w.productName}</h1>
            <p className="text-sm text-muted-foreground">
              {t("detail.summary", { code: w.productCode, type: t(`type.${w.type}`), qty: w.qty, uom: w.uom })}
              {w.customer ? t("detail.customer", { customer: w.customer, so: w.salesOrder }) : ""}
              {t("detail.due", { date: fmtDate(w.dueDate) })}
            </p>
          </div>
          <div className="flex gap-2">
            {canOperate && w.status !== "done" ? (
              <Button variant="outline" asChild>
                <Link to={`/manufacturing/terminal?wo=${w.id}`}>
                  <ClipboardText /> {t("detail.openTerminal")}
                </Link>
              </Button>
            ) : null}
            {canWrite && next ? (
              <Button
                disabled={setStatus.isPending}
                onClick={() =>
                  setStatus.mutate(
                    { id: w.id, status: next },
                    { onSuccess: () => toast.success(t("detail.statusChanged", { status: t(`status.${next}`) })), onError: (e) => toast.error(errorText(e, t("error"))) },
                  )
                }
              >
                {t("detail.advance", { status: t(`status.${next}`) })} <ArrowRight />
              </Button>
            ) : null}
          </div>
        </div>
        <WorkflowStepper stages={stages(w, t)} />
      </Card>

      <section className="space-y-2">
        <h2 className="text-base font-semibold">{t("detail.routing")}</h2>
        <RoutingFlow operations={w.operations} target={w.qty} />
      </section>

      <div className="flex gap-1 border-b border-border">
        {TABS.filter((id) => id !== "asbuilt" || w.type === "assembly").map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === id ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {t(`detail.tabs.${id}`)}
            {id === "kit" ? ` (${Math.round((w.kit.reduce((s, k) => s + k.picked, 0) / Math.max(1, w.kit.reduce((s, k) => s + k.required, 0))) * 100)}%)` : ""}
            {id === "asbuilt" ? ` (${w.asBuilt.length}/${w.qty})` : ""}
          </button>
        ))}
      </div>

      {tab === "bom" ? <BomTree root={w.bom} buildQty={w.qty} defaultDepth={2} /> : null}

      {tab === "kit" ? (
        <div className="max-w-2xl">
          <KittingList
            lines={w.kit}
            scan={canOperate}
            onPick={(lineId, qty) => (canOperate ? pick.mutate({ id: w.id, lineId, qty }, { onError: (e) => toast.error(errorText(e, t("error"))) }) : toast.error(t("detail.noKitAccess")))}
            onError={(m) => toast.error(m)}
          />
          <p className="mt-2 text-xs text-muted-foreground">{t("detail.kitHint")}</p>
        </div>
      ) : null}

      {tab === "drawing" ? <DrawingViewer title={t("detail.drawingTitle")} revisions={w.drawings} /> : null}

      {tab === "asbuilt" ? (
        <div className="space-y-4">
          {running ? (
            <WorkInstructionRunner
              steps={w.instructions}
              onComplete={(result) => {
                const serial = `BC600-2610-${String(Math.floor(Math.random() * 9000) + 1000)}`;
                const labelOf = Object.fromEntries(w.instructions.flatMap((st) => st.checks.map((c) => [c.id, c.kind === "measure" ? `${c.label} (${c.spec.unit})` : c.label])));
                const checks = Object.fromEntries(
                  Object.entries(result)
                    .filter(([, r]) => r.value !== "ok" && r.value !== "photo")
                    .map(([k, r]) => [labelOf[k] ?? k, r.value]),
                );
                asBuilt.mutate(
                  { id: w.id, serial, checks },
                  {
                    onSuccess: () => {
                      toast.success(t("detail.unitRecorded", { serial }));
                      setRunning(false);
                    },
                    onError: (e) => toast.error(errorText(e, t("error"))),
                  },
                );
              }}
            />
          ) : (
            <>
              {canOperate && w.asBuilt.length < w.qty ? (
                <Button onClick={() => setRunning(true)}>
                  <ClipboardText /> {t("detail.startBuild")}
                </Button>
              ) : null}
              <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
                <table className="w-full text-sm">
                  <thead className="bg-surface-muted text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">{t("detail.asbuiltCols.serial")}</th>
                      <th className="px-3 py-2 text-left font-medium">{t("detail.asbuiltCols.built")}</th>
                      <th className="px-3 py-2 text-left font-medium">{t("detail.asbuiltCols.by")}</th>
                      <th className="px-3 py-2 text-left font-medium">{t("detail.asbuiltCols.checks")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.asBuilt.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                          {t("detail.asbuiltEmpty")}
                        </td>
                      </tr>
                    ) : null}
                    {w.asBuilt.map((u) => (
                      <tr key={u.serial} className="border-t border-border">
                        <td className="px-3 py-2 font-mono">{u.serial}</td>
                        <td className="px-3 py-2">{fmtDateTime(u.builtAt)}</td>
                        <td className="px-3 py-2">{u.by}</td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {Object.entries(u.checks)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(" · ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : null}

      {tab === "label" ? (
        <div className="flex flex-wrap gap-6">
          {(w.asBuilt.length ? w.asBuilt.map((u) => u.serial) : [`${w.number}-LOT`]).slice(0, 4).map((code) => (
            <ProductLabel
              key={code}
              title={w.productName}
              code={code}
              qrValue={`${window.location.origin}/manufacturing/work-orders/${w.id}`}
              fields={[
                { label: t("detail.label.code"), value: w.productCode },
                { label: t("detail.label.wo"), value: w.number },
                { label: t("detail.label.customer"), value: w.customer ?? t("detail.label.stock") },
                { label: t("detail.label.date"), value: fmtDate(new Date().toISOString()) },
              ]}
              footer={t("detail.label.footer")}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
