/**
 * @floorplan P-07
 * @reference /design/floorplans/terminal
 *
 * Terminal operator di lantai produksi (tablet, berdiri, kadang bersarung
 * tangan): pilih WO & operasi, mulai/jeda/selesai, lalu laporkan qty baik dan
 * reject dengan keypad besar. Aturan qty & alasan reject ditegakkan server.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button, Keypad, OperationTimer, RoutingFlow } from "@ozwals/ui";
import { MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { usePauseOp, useReportOp, useStartOp, useWorkOrder, useWorkOrders } from "../mfg.queries";
import { errorText } from "../mfg.format";

/** Reject reason codes; labels are `mfg:terminal.reasons.<code>`. */
const REASONS = ["porosity", "dimension", "crack", "paint", "material", "other"] as const;

export function OperatorTerminalPage() {
  const { t } = useTranslation("mfg");
  const [params, setParams] = useSearchParams();
  const woId = params.get("wo") ?? undefined;
  const list = useWorkOrders();
  const active = useMemo(() => (list.data ?? []).filter((w) => ["released", "kitting", "in_progress"].includes(w.status)), [list.data]);
  const wo = useWorkOrder(woId);
  const [opId, setOpId] = useState<string | undefined>();
  const [field, setField] = useState<"good" | "reject">("good");
  const [good, setGood] = useState("");
  const [reject, setReject] = useState("");
  const [reason, setReason] = useState<(typeof REASONS)[number] | undefined>();
  const [fieldError, setFieldError] = useState<string | null>(null);
  const start = useStartOp();
  const pause = usePauseOp();
  const report = useReportOp();

  // Default to the first unfinished operation of the chosen WO.
  useEffect(() => {
    if (!wo.data) return;
    if (!opId || !wo.data.operations.some((o) => o.id === opId)) {
      setOpId(wo.data.operations.find((o) => o.status !== "done")?.id ?? wo.data.operations[0]?.id);
    }
  }, [wo.data, opId]);

  const w = wo.data;
  const op = w?.operations.find((o) => o.id === opId);
  const timer = w && op ? (w.timers[op.id] ?? { state: "idle" as const, accumulatedSeconds: 0 }) : undefined;
  const remaining = op ? op.qtyIn - op.qtyGood - op.qtyReject : 0;

  const submit = () => {
    if (!w || !op) return;
    setFieldError(null);
    report.mutate(
      { id: w.id, opId: op.id, good: Number(good || 0), reject: Number(reject || 0), rejectReason: reason ? t(`terminal.reasons.${reason}`) : undefined },
      {
        onSuccess: () => {
          toast.success(t("terminal.reported", { good: good || 0, reject: reject || 0 }));
          setGood("");
          setReject("");
          setReason(undefined);
          setField("good");
        },
        onError: (e) => {
          if (e instanceof ApiError && e.fieldErrors) setFieldError(Object.values(e.fieldErrors).flat().join(" "));
          else toast.error(errorText(e, t("error")));
        },
      },
    );
  };

  return (
    <div className="space-y-4" data-density="cozy">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-2xl font-semibold">{t("terminal.title")}</h1>
        {active.map((a) => (
          <Button key={a.id} size="sm" variant={a.id === woId ? "default" : "outline"} onClick={() => setParams({ wo: a.id })}>
            {a.number}
          </Button>
        ))}
      </div>

      {!w ? (
        <MessageStrip tone="info">{t("terminal.pick")}</MessageStrip>
      ) : (
        <>
          <div>
            <p className="text-sm text-muted-foreground">
              {w.number} · {w.qty} {w.uom}
            </p>
            <p className="text-xl font-semibold">{w.productName}</p>
          </div>
          <RoutingFlow operations={w.operations} target={w.qty} selectedId={opId} onSelect={(o) => setOpId(o.id)} />

          {op && timer ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
                  <p className="text-sm text-muted-foreground">
                    OP {op.seq} · {op.workCenter}
                  </p>
                  <p className="text-2xl font-bold">{op.name}</p>
                  <p className="mt-1 text-sm">
                    {t("terminal.remaining")} <span className="text-lg font-bold tabular-nums">{remaining}</span> {w.uom}
                  </p>
                </div>
                <OperationTimer
                  state={timer.state}
                  startedAt={timer.startedAt}
                  accumulatedSeconds={timer.accumulatedSeconds}
                  standardMinutes={op.stdMinutes}
                  onStart={() => start.mutate({ id: w.id, opId: op.id }, { onError: (e) => toast.error(errorText(e, t("error"))) })}
                  onPause={() => pause.mutate({ id: w.id, opId: op.id }, { onError: (e) => toast.error(errorText(e, t("error"))) })}
                  onFinish={() => {
                    setGood(String(remaining));
                    setField("good");
                    toast.info(t("terminal.checkQty"));
                  }}
                />
              </div>

              <div className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-4">
                <div className="grid grid-cols-2 gap-2">
                  {(["good", "reject"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setField(f)}
                      className={`rounded-[var(--radius-card)] border-2 p-3 text-left ${field === f ? (f === "good" ? "border-success bg-success/8" : "border-danger bg-danger/8") : "border-border"}`}
                    >
                      <p className="text-sm text-muted-foreground">{t(f === "good" ? "terminal.good" : "terminal.reject")}</p>
                      <p className={`text-4xl font-bold tabular-nums ${f === "good" ? "text-success" : "text-danger"}`}>{(f === "good" ? good : reject) || "0"}</p>
                    </button>
                  ))}
                </div>
                <Keypad value={field === "good" ? good : reject} onChange={field === "good" ? setGood : setReject} uom={w.uom} disabled={op.status === "done"} />
                {Number(reject || 0) > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {REASONS.map((r) => (
                      <Button key={r} size="sm" variant={reason === r ? "default" : "outline"} onClick={() => setReason(r)}>
                        {t(`terminal.reasons.${r}`)}
                      </Button>
                    ))}
                  </div>
                ) : null}
                {fieldError ? <MessageStrip tone="danger">{fieldError}</MessageStrip> : null}
                <Button size="touch" className="w-full" disabled={report.isPending || op.status === "done"} onClick={submit}>
                  {t("terminal.report")}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
