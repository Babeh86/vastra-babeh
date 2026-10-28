/** Editor routing per Order Request — operasi, work center, setup/run, queue/wait, beban otomatis. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash } from "@phosphor-icons/react";
import { Button, Input, Select } from "@ozwals/ui";
import { MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { toast } from "sonner";
import { machineQueries } from "@/features/master/master.api";
import { useSaveRouting, type OrderRequest, type RoutingOp } from "../ppic.api";

const cell = "py-1.5 pr-2 align-top";
const num = "text-right tabular-nums";
let seq = 0;
const newId = () => `op-ui-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Beban operasi (jam) = (setup + run × qty) ÷ 60 ÷ (OEE/100). */
const loadOf = (o: RoutingOp, qty: number, oeePct: number) =>
  (Number(o.setupMin || 0) + Number(o.runMinPerUnit || 0) * qty) / 60 / (Math.max(1, oeePct) / 100);

export function RoutingEditor({ order, canWrite }: { order: OrderRequest; canWrite: boolean }) {
  const { t } = useTranslation("ppic");
  const machines = machineQueries.useLookup().data?.rows ?? [];
  const save = useSaveRouting();
  const [rows, setRows] = useState<RoutingOp[]>(order.routing);
  const errors = save.error instanceof ApiError ? (save.error.fieldErrors ?? {}) : {};
  const fe = (field: string) => errors[field]?.[0];
  const qty = Number(order.qty) || 1;

  const oeeOf = (o: RoutingOp) => machines.find((m) => m.id === o.machineId)?.oeePct ?? 85;
  const loads = rows.map((o) => loadOf(o, qty, oeeOf(o)));
  const maxLoad = Math.max(0, ...loads);

  const update = (id: string, patch: Partial<RoutingOp>) => setRows((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id: string) => setRows((cur) => cur.filter((r) => r.id !== id));
  const add = () =>
    setRows((cur) => [
      ...cur,
      {
        id: newId(),
        seq: (cur.length + 1) * 10,
        name: "",
        machineId: machines[0]?.id,
        machineName: machines[0]?.name ?? "",
        setupMin: "15",
        runMinPerUnit: "5",
        operators: 1,
        queueMin: "60",
        waitMin: "30",
        loadHours: "0",
        bottleneck: false,
      },
    ]);

  return (
    <div className="space-y-3">
      {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? <MessageStrip tone="danger">{save.error.message}</MessageStrip> : null}
      {fe("ops") ? <MessageStrip tone="danger">{fe("ops")}</MessageStrip> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t("routingEditor.hint", { revision: order.routingRevision })}</p>
        {canWrite ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={add}>
              <Plus /> {t("routingEditor.add")}
            </Button>
            <Button type="button" size="sm" onClick={() => save.mutate({ id: order.id, body: { ops: rows } }, { onSuccess: () => toast.success(t("routingEditor.saved")) })} disabled={save.isPending}>
              {t("routingEditor.save")}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2 pr-2 text-right font-medium">{t("routing.seq")}</th>
              <th className="pb-2 pr-2 font-medium">{t("routing.op")}</th>
              <th className="pb-2 pr-2 font-medium">{t("routing.machine")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("routing.setup")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("routing.run")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("routing.operators")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("routing.queue")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("routing.wait")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("routing.load")}</th>
              <th className="pb-2 text-right font-medium">{t("bom.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const isBottleneck = maxLoad > 0 && loads[i] === maxLoad;
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className={`${cell} ${num}`}>{r.seq}</td>
                  <td className={cell}>
                    <Input aria-label={t("routing.op")} value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} disabled={!canWrite} className={fe(`ops.${i}.name`) ? "border-danger" : undefined} />
                  </td>
                  <td className={cell}>
                    <Select
                      aria-label={t("routing.machine")}
                      value={r.machineId ?? ""}
                      onChange={(e) => {
                        const m = machines.find((x) => x.id === e.target.value);
                        update(r.id, { machineId: m?.id, machineName: m?.name ?? "" });
                      }}
                      disabled={!canWrite}
                    >
                      <option value="">{r.machineName || "—"}</option>
                      {machines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className={cell}>
                    <Input aria-label={t("routing.setup")} inputMode="decimal" value={r.setupMin} onChange={(e) => update(r.id, { setupMin: e.target.value.replace(",", ".") })} disabled={!canWrite} className={`${num} ${fe(`ops.${i}.setupMin`) ? "border-danger" : ""}`} />
                  </td>
                  <td className={cell}>
                    <Input aria-label={t("routing.run")} inputMode="decimal" value={r.runMinPerUnit} onChange={(e) => update(r.id, { runMinPerUnit: e.target.value.replace(",", ".") })} disabled={!canWrite} className={`${num} ${fe(`ops.${i}.runMinPerUnit`) ? "border-danger" : ""}`} />
                  </td>
                  <td className={cell}>
                    <Input aria-label={t("routing.operators")} inputMode="numeric" value={String(r.operators)} onChange={(e) => update(r.id, { operators: Number(e.target.value.replace(/\D/g, "")) || 1 })} disabled={!canWrite} className={num} />
                  </td>
                  <td className={cell}>
                    <Input aria-label={t("routing.queue")} inputMode="decimal" value={r.queueMin} onChange={(e) => update(r.id, { queueMin: e.target.value.replace(",", ".") })} disabled={!canWrite} className={`${num} ${fe(`ops.${i}.queueMin`) ? "border-danger" : ""}`} />
                  </td>
                  <td className={cell}>
                    <Input aria-label={t("routing.wait")} inputMode="decimal" value={r.waitMin} onChange={(e) => update(r.id, { waitMin: e.target.value.replace(",", ".") })} disabled={!canWrite} className={`${num} ${fe(`ops.${i}.waitMin`) ? "border-danger" : ""}`} />
                  </td>
                  <td className={`${cell} ${num}`}>
                    <span className={isBottleneck ? "font-medium text-danger" : undefined}>
                      {loads[i]!.toFixed(2)} {t("routing.hours")}
                      {isBottleneck ? ` · ${t("routing.bottleneck")}` : ""}
                    </span>
                  </td>
                  <td className={`${cell} text-right`}>
                    {canWrite ? (
                      <Button type="button" size="icon-xs" variant="ghost" aria-label={t("routingEditor.remove")} onClick={() => remove(r.id)}>
                        <Trash />
                      </Button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
