/**
 * @floorplan P-06
 * @reference /design/floorplans/analytical-report
 *
 * Quality control: SPC per karakteristik, Pareto cacat, input inspeksi dengan
 * ukuran bertoleransi (OK/NG langsung), dan daftar NCR beserta disposisinya.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, Card, ControlChart, MeasurementInput, ParetoChart, StatusBadge, type StatusTone } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { useCreateInspection, useQuality, useWorkOrders } from "../mfg.queries";
import { errorText, fmtDate } from "../mfg.format";
import type { QualitySummary } from "../mfg.api";

const DISPOSITION_TONE: Record<QualitySummary["ncr"][number]["disposition"], StatusTone> = {
  open: "danger",
  rework: "warning",
  scrap: "neutral",
  use_as_is: "info",
};

export function QualityPage() {
  const { t } = useTranslation("mfg");
  const quality = useQuality();
  const wos = useWorkOrders();
  const create = useCreateInspection();
  const canInspect = useHasPermission("mfg.quality.write");
  const [charId, setCharId] = useState("len");
  const [woId, setWoId] = useState("");
  const [values, setValues] = useState(["", "", ""]);

  if (quality.isPending) return <LoadingState variant="page" />;
  if (quality.isError || !quality.data) return <ErrorState title={t("quality.loadFailed")} />;
  const q = quality.data;
  const ch = q.characteristics.find((c) => c.id === charId) ?? q.characteristics[0]!;
  const selectCls = "h-[var(--control-h)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t("quality.title")}</h1>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{t("quality.spc")}</p>
            <select aria-label={t("quality.characteristic")} value={charId} onChange={(e) => setCharId(e.target.value)} className={selectCls}>
              {q.characteristics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <ControlChart points={ch.points} usl={ch.spec.usl} lsl={ch.spec.lsl} unit={ch.spec.unit} />
          <p className="text-xs text-muted-foreground">{t("quality.spcHint")}</p>
        </Card>
        <Card className="space-y-3 p-4">
          <p className="text-sm font-medium">{t("quality.pareto")}</p>
          <ParetoChart items={q.defects} />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="space-y-4 p-4">
          <p className="text-sm font-medium">{t("quality.inspect")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <select aria-label={t("quality.workOrder")} value={woId} onChange={(e) => setWoId(e.target.value)} className={selectCls}>
              <option value="">{t("quality.pickWo")}</option>
              {(wos.data ?? []).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.number} · {w.productName}
                </option>
              ))}
            </select>
            <select aria-label={t("quality.characteristic")} value={charId} onChange={(e) => setCharId(e.target.value)} className={selectCls}>
              {q.characteristics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {values.map((v, i) => (
              <MeasurementInput key={i} label={t("quality.sample", { n: i + 1 })} spec={ch.spec} value={v} onChange={(nv) => setValues((vs) => vs.map((x, j) => (j === i ? nv : x)))} />
            ))}
          </div>
          <Button
            disabled={!canInspect || !woId || create.isPending}
            onClick={() =>
              create.mutate(
                { workOrderId: woId, characteristicId: ch.id, values: values.filter((v) => v !== "").map((v) => Number(v.replace(",", "."))) },
                {
                  onSuccess: (r) => {
                    toast[r.result === "pass" ? "success" : "error"](t(r.result === "pass" ? "quality.passed" : "quality.failed"));
                    setValues(["", "", ""]);
                  },
                  onError: (e) => toast.error(errorText(e, t("error"))),
                },
              )
            }
          >
            {t("quality.save")}
          </Button>
          {!canInspect ? <p className="text-xs text-muted-foreground">{t("quality.needQc")}</p> : null}
          {q.inspections.length ? (
            <ul className="divide-y divide-border text-sm">
              {q.inspections.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2">
                  <span>
                    <span className="font-mono">{i.workOrder}</span> · {i.characteristic} · {i.values.join(" / ")} {i.spec.unit}
                  </span>
                  <StatusBadge label={t(i.result === "pass" ? "quality.pass" : "quality.fail")} tone={i.result === "pass" ? "success" : "danger"} />
                </li>
              ))}
            </ul>
          ) : null}
        </Card>

        <Card className="space-y-3 p-4">
          <p className="text-sm font-medium">{t("quality.ncr")}</p>
          <ul className="divide-y divide-border">
            {q.ncr.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium">
                    <span className="font-mono">{n.number}</span> · {n.defect}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("quality.ncrMeta", { wo: n.workOrder, qty: n.qty, date: fmtDate(n.at) })}
                  </p>
                </div>
                <StatusBadge label={t(`quality.disposition.${n.disposition}`)} tone={DISPOSITION_TONE[n.disposition]} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
