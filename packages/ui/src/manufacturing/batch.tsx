import { useTranslation } from "react-i18next";
import { useState, type ReactNode } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { cn, getFormatterConfig } from "@ozwals/utils";
import { Button } from "../button";
import { TreeChart, type TreeChartNode } from "../data-containers/tree-chart";

// ── Recipe ─────────────────────────────────────────────────────────────────

export type RecipeLine = {
  id: string;
  code: string;
  name: string;
  /** Share of the batch, in percent. All lines should sum to 100. */
  percent: number;
  /** ± tolerance in percent of the line's own quantity. */
  tolerance: number;
  uom: string;
};

/**
 * Formula / recipe for batch & process manufacturing (food, chemical, paint):
 * ingredients as percentages with tolerance, scaled live to a batch size. The
 * total is checked against 100%.
 */
export function RecipeEditor({
  lines,
  onChange,
  batchSize,
  onBatchSizeChange,
  batchUom = "kg",
  readOnly = false,
  className,
}: {
  lines: RecipeLine[];
  onChange?: (lines: RecipeLine[]) => void;
  batchSize: number;
  onBatchSizeChange?: (size: number) => void;
  batchUom?: string;
  readOnly?: boolean;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const total = Math.round(lines.reduce((s, l) => s + l.percent, 0) * 100) / 100;
  const ok = Math.abs(total - 100) < 0.01;
  const patch = (id: string, p: Partial<RecipeLine>) => onChange?.(lines.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const num = (v: string) => Number(v.replace(",", ".")) || 0;
  const cell = "h-8 w-full rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm tabular-nums outline-none focus:border-primary";

  return (
    <div className={cn("space-y-3", className)}>
      <label className="flex items-center gap-2 text-sm">
        {t("ui.recipe.batchSize")}
        <input type="number" value={batchSize} disabled={readOnly} onChange={(e) => onBatchSizeChange?.(num(e.target.value))} className={cn(cell, "w-28")} />
        {batchUom}
      </label>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-surface-muted text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">{t("ui.recipe.ingredient")}</th>
              <th className="w-24 px-3 py-2 text-right font-medium">%</th>
              <th className="w-24 px-3 py-2 text-right font-medium">{t("ui.recipe.tolerance")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("ui.recipe.dose")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("ui.recipe.range")}</th>
              {!readOnly ? <th className="w-10" /> : null}
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const qty = (batchSize * l.percent) / 100;
              const tol = (qty * l.tolerance) / 100;
              const f = (n: number) => n.toLocaleString(getFormatterConfig().numberLocale, { maximumFractionDigits: 3 });
              return (
                <tr key={l.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    <span className="font-mono text-xs text-muted-foreground">{l.code}</span> {l.name}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {readOnly ? l.percent : <input aria-label={t("ui.recipe.percentOf", { name: l.name })} value={l.percent} onChange={(e) => patch(l.id, { percent: num(e.target.value) })} className={cn(cell, "text-right")} />}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {readOnly ? l.tolerance : <input aria-label={t("ui.recipe.toleranceOf", { name: l.name })} value={l.tolerance} onChange={(e) => patch(l.id, { tolerance: num(e.target.value) })} className={cn(cell, "text-right")} />}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {f(qty)} {l.uom}
                  </td>
                  <td className="px-3 py-2 text-right text-xs tabular-nums text-muted-foreground">
                    {f(qty - tol)} – {f(qty + tol)}
                  </td>
                  {!readOnly ? (
                    <td className="px-1">
                      <Button size="iconSm" variant="ghost" aria-label={t("ui.recipe.remove")} onClick={() => onChange?.(lines.filter((x) => x.id !== l.id))}>
                        <Trash />
                      </Button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-border bg-surface-muted">
              <td className="px-3 py-2 font-medium">{t("ui.recipe.total")}</td>
              <td className={cn("px-3 py-2 text-right font-bold tabular-nums", ok ? "text-success" : "text-danger")}>{total}%</td>
              <td colSpan={readOnly ? 3 : 4} className="px-3 py-2 text-xs text-muted-foreground">
                {ok ? t("ui.recipe.complete") : t("ui.recipe.incomplete", { diff: Math.round((100 - total) * 100) / 100 })}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {!readOnly ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onChange?.([...lines, { id: `r-${Date.now()}`, code: "BHN-NEW", name: t("ui.recipe.newItem"), percent: 0, tolerance: 1, uom: batchUom }])}
        >
          <Plus /> {t("ui.recipe.add")}
        </Button>
      ) : null}
    </div>
  );
}

// ── Lot expiry ────────────────────────────────────────────────────────────

/** Days-to-expiry badge: red when expired, amber within `warnDays`, green otherwise. FEFO at a glance. */
export function ExpiryBadge({ expiresAt, warnDays = 30, today = new Date() }: { expiresAt: string; warnDays?: number; today?: Date }) {
  const { t } = useTranslation("common");
  const days = Math.ceil((new Date(expiresAt).getTime() - today.getTime()) / 86_400_000);
  const cls = days < 0 ? "bg-danger/12 text-danger" : days <= warnDays ? "bg-warning/18 text-warning-foreground" : "bg-success/12 text-success";
  const text = days < 0 ? t("ui.expiry.expired", { days: -days }) : days === 0 ? t("ui.expiry.today") : t("ui.expiry.left", { days });
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", cls)} title={new Date(expiresAt).toLocaleDateString(getFormatterConfig().locale)}>
      {text}
    </span>
  );
}

// ── Yield balance ─────────────────────────────────────────────────────────

/**
 * Input vs output vs losses for a batch / work order: the material balance
 * that must close. An unexplained difference is shown, not hidden.
 */
export function YieldBalance({
  input,
  output,
  losses,
  uom,
  className,
}: {
  input: number;
  output: number;
  losses: { label: string; qty: number }[];
  uom: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const lost = losses.reduce((s, l) => s + l.qty, 0);
  const unexplained = Math.round((input - output - lost) * 1000) / 1000;
  const yieldPct = input ? Math.round((output / input) * 1000) / 10 : 0;
  const bar = (v: number) => `${input ? Math.max(0, (v / input) * 100) : 0}%`;
  return (
    <div className={cn("rounded-[var(--radius-card)] border border-border bg-surface p-4", className)}>
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-medium">{t("ui.yield.title")}</p>
        <p className={cn("text-3xl font-bold tabular-nums", yieldPct >= 95 ? "text-success" : yieldPct >= 85 ? "text-warning" : "text-danger")}>{yieldPct}%</p>
      </div>
      <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-surface-muted">
        <div className="bg-success" style={{ width: bar(output) }} title={`Output ${output} ${uom}`} />
        {losses.map((l, i) => (
          <div key={l.label} className={i % 2 ? "bg-warning" : "bg-danger"} style={{ width: bar(l.qty) }} title={`${l.label} ${l.qty} ${uom}`} />
        ))}
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>{t("ui.yield.input")}</dt>
          <dd className="font-semibold tabular-nums">
            {input} {uom}
          </dd>
        </div>
        <div className="flex justify-between text-success">
          <dt>{t("ui.yield.output")}</dt>
          <dd className="font-semibold tabular-nums">
            {output} {uom}
          </dd>
        </div>
        {losses.map((l) => (
          <div key={l.label} className="flex justify-between text-muted-foreground">
            <dt>{l.label}</dt>
            <dd className="tabular-nums">
              {l.qty} {uom}
            </dd>
          </div>
        ))}
        <div className={cn("flex justify-between border-t border-border pt-1", unexplained !== 0 ? "font-semibold text-danger" : "text-muted-foreground")}>
          <dt>{t("ui.yield.unexplained")}</dt>
          <dd className="tabular-nums">
            {unexplained} {uom}
          </dd>
        </div>
      </dl>
    </div>
  );
}

// ── Lot genealogy ─────────────────────────────────────────────────────────

export type LotNode = {
  lot: string;
  item: string;
  qty: string;
  kind: "fg" | "wip" | "raw";
  date?: string;
  supplier?: string;
};


/**
 * Traceability tree. "Backward" = from a finished lot down to every material
 * lot consumed (recall source). "Forward" = from a material lot up to every
 * product that contains it (recall impact). The caller supplies the tree for
 * each direction; this draws both with a toggle.
 */
export function LotGenealogy({
  backward,
  forward,
  renderExtra,
  className,
}: {
  backward: TreeChartNode<LotNode>;
  forward?: TreeChartNode<LotNode>;
  renderExtra?: (n: LotNode) => ReactNode;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const [dir, setDir] = useState<"backward" | "forward">("backward");
  const root = dir === "forward" && forward ? forward : backward;
  return (
    <div className={cn("space-y-3", className)}>
      {forward ? (
        <div className="inline-flex rounded-[var(--radius-button)] border border-border p-0.5 text-sm">
          {(["backward", "forward"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDir(d)}
              className={cn("rounded-[var(--radius-button)] px-3 py-1", dir === d ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
            >
              {t(`ui.lot.${d}`)}
            </button>
          ))}
        </div>
      ) : null}
      <TreeChart
        roots={[root]}
        renderNode={(n) => (
          <>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[11px] font-medium",
                n.kind === "fg" ? "bg-success/12 text-success" : n.kind === "wip" ? "bg-info/12 text-info" : "bg-surface-muted text-muted-foreground",
              )}
            >
              {t(`ui.lot.${n.kind}`)}
            </span>
            <p className="mt-1.5 font-mono text-sm font-semibold">{n.lot}</p>
            <p className="text-xs">{n.item}</p>
            <p className="text-xs text-muted-foreground">
              {n.qty}
              {n.date ? ` · ${n.date}` : ""}
            </p>
            {n.supplier ? <p className="text-[11px] text-muted-foreground">{n.supplier}</p> : null}
            {renderExtra?.(n)}
          </>
        )}
      />
    </div>
  );
}
