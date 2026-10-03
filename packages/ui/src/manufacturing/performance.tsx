import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { cn, getFormatterConfig } from "@ozwals/utils";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "../chart";
import { MACHINE_STATE, type MachineState } from "./machine-status";

// ── OEE ────────────────────────────────────────────────────────────────────

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const oeeTone = (v: number) => (v >= 0.85 ? "text-success" : v >= 0.6 ? "text-warning" : "text-danger");

/**
 * OEE = Availability × Performance × Quality, each with what it lost. 85% is
 * the conventional world-class mark; the colour follows it.
 *
 *   <OeeBreakdown availability={0.9} performance={0.88} quality={0.97}
 *     losses={{ availability: "Breakdown 42m, setup 25m", performance: "Speed loss", quality: "12 reject" }} />
 */
export function OeeBreakdown({
  availability,
  performance,
  quality,
  losses,
  title,
  className,
}: {
  availability: number;
  performance: number;
  quality: number;
  losses?: { availability?: string; performance?: string; quality?: string };
  title?: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const oee = availability * performance * quality;
  const parts: { key: "availability" | "performance" | "quality"; value: number }[] = [
    { key: "availability", value: availability },
    { key: "performance", value: performance },
    { key: "quality", value: quality },
  ];
  return (
    <div className={cn("rounded-[var(--radius-card)] border border-border bg-surface p-4", className)}>
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-medium">{title ?? t("ui.oee.title")}</p>
        <p className={cn("text-4xl font-bold tabular-nums", oeeTone(oee))}>{pct(oee)}</p>
      </div>
      <p className="text-xs text-muted-foreground">{t("ui.oee.formula")}</p>
      <div className="mt-4 space-y-3">
        {parts.map((p) => (
          <div key={p.key}>
            <div className="flex justify-between text-sm">
              <span>{t(`ui.oee.${p.key}`)}</span>
              <span className={cn("font-semibold tabular-nums", oeeTone(p.value))}>{pct(p.value)}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: pct(p.value) }} />
            </div>
            {losses?.[p.key] ? <p className="mt-0.5 text-xs text-muted-foreground">{t("ui.oee.loss", { text: losses[p.key] })}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── State timeline (downtime) ────────────────────────────────────────────

export type StateSegment = { state: MachineState; start: string; end: string; reason?: string };
export type StateTimelineRow = { id: string; label: ReactNode; segments: StateSegment[] };

const hhmm = (d: Date) => d.toLocaleTimeString(getFormatterConfig().locale, { hour: "2-digit", minute: "2-digit" });

/**
 * What each machine actually did through a shift — one bar per machine,
 * coloured by state. Unlike a Gantt (the plan), this is the record. Hover a
 * segment for its time and reason.
 */
export function StateTimeline({ rows, from, to, className }: { rows: StateTimelineRow[]; from: string; to: string; className?: string }) {
  const { t } = useTranslation("common");
  const start = new Date(from).getTime();
  const span = new Date(to).getTime() - start || 1;
  const ticks = Array.from({ length: 5 }, (_, i) => new Date(start + (span * i) / 4));
  const used = Array.from(new Set(rows.flatMap((r) => r.segments.map((s) => s.state))));

  return (
    <div className={cn("rounded-[var(--radius-card)] border border-border bg-surface p-4", className)}>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="grid grid-cols-[9rem_1fr] items-center gap-3">
            <div className="truncate text-sm font-medium">{row.label}</div>
            <div className="relative h-7 overflow-hidden rounded bg-surface-muted">
              {row.segments.map((s, i) => {
                const a = new Date(s.start).getTime();
                const b = new Date(s.end).getTime();
                const left = ((a - start) / span) * 100;
                const width = ((b - a) / span) * 100;
                const tip = `${t(`ui.machine.${s.state}`)} ${hhmm(new Date(a))}–${hhmm(new Date(b))}${s.reason ? ` · ${s.reason}` : ""}`;
                return <div key={i} title={tip} className={cn("absolute inset-y-0", MACHINE_STATE[s.state].bar)} style={{ left: `${left}%`, width: `${width}%` }} />;
              })}
            </div>
          </div>
        ))}
        <div className="grid grid-cols-[9rem_1fr] gap-3">
          <span />
          <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
            {ticks.map((t) => (
              <span key={t.getTime()}>{hhmm(t)}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs">
        {used.map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-sm", MACHINE_STATE[s].bar)} />
            {t(`ui.machine.${s}`)}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Capacity load ─────────────────────────────────────────────────────────

export type CapacityPoint = { label: string; load: number; capacity: number };

/**
 * Planned load vs available capacity per period for one work center. Bars
 * over capacity turn red — the question a Gantt cannot answer: are we
 * overbooked next week?
 */
export function CapacityLoadChart({ points, unit: unitProp, className = "aspect-auto h-60 w-full" }: { points: CapacityPoint[]; unit?: string; className?: string }) {
  const { t } = useTranslation("common");
  const unit = unitProp ?? t("ui.capacity.hours");
  const data = points.map((p) => ({ ...p, within: Math.min(p.load, p.capacity), over: Math.max(0, p.load - p.capacity) }));
  const capacity = Math.max(...points.map((p) => p.capacity));
  const config = {
    within: { label: t("ui.capacity.load", { unit }), color: "var(--chart-1)" },
    over: { label: t("ui.capacity.over", { unit }), color: "var(--danger)" },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={className}>
      <BarChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} />
        <YAxis tickLine={false} axisLine={false} width={36} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ReferenceLine y={capacity} stroke="var(--foreground)" strokeDasharray="4 4" label={{ value: t("ui.capacity.capacity", { n: capacity, unit }), position: "insideTopRight", fontSize: 10 }} />
        <Bar dataKey="within" stackId="a" fill="var(--color-within)" />
        <Bar dataKey="over" stackId="a" fill="var(--color-over)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

// ── Line rate (repetitive) ────────────────────────────────────────────────

export type HourlyOutput = { hour: string; target: number; actual: number };

/**
 * Repetitive-line scoreboard: output per hour against the hourly target, the
 * running total and the gap, plus takt time. Built for a TV by the line.
 */
export function LineRateBoard({ line, product, taktSeconds, hours, className }: { line: string; product: string; taktSeconds: number; hours: HourlyOutput[]; className?: string }) {
  const { t } = useTranslation("common");
  const target = hours.reduce((s, h) => s + h.target, 0);
  const actual = hours.reduce((s, h) => s + h.actual, 0);
  const gap = actual - target;
  return (
    <div className={cn("rounded-[var(--radius-card)] border border-border bg-surface p-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{line}</p>
          <p className="text-xl font-semibold">{product}</p>
        </div>
        <div className="flex gap-6 text-center">
          <div>
            <p className="text-xs text-muted-foreground">{t("ui.lineRate.target")}</p>
            <p className="text-3xl font-bold tabular-nums">{target}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("ui.lineRate.actual")}</p>
            <p className="text-3xl font-bold tabular-nums">{actual}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("ui.lineRate.gap")}</p>
            <p className={cn("text-3xl font-bold tabular-nums", gap < 0 ? "text-danger" : "text-success")}>
              {gap > 0 ? "+" : ""}
              {gap}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("ui.lineRate.takt")}</p>
            <p className="text-3xl font-bold tabular-nums">{taktSeconds}s</p>
          </div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {hours.map((h) => {
          const ok = h.actual >= h.target;
          return (
            <div key={h.hour} className={cn("rounded-[var(--radius-input)] border p-2 text-center", ok ? "border-success/40 bg-success/8" : "border-danger/40 bg-danger/8")}>
              <p className="text-[11px] text-muted-foreground">{h.hour}</p>
              <p className={cn("text-lg font-bold tabular-nums", ok ? "text-success" : "text-danger")}>{h.actual}</p>
              <p className="text-[11px] tabular-nums text-muted-foreground">/ {h.target}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
