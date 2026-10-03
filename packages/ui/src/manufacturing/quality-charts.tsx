import { useTranslation } from "react-i18next";
import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ReferenceLine, XAxis, YAxis, Cell, Dot, type DotProps } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "../chart";

export type ControlPoint = { label: string; value: number };

/** Mean ± 3σ from the data — used when no fixed limits are given. */
export function controlLimits(values: number[]) {
  const n = values.length || 1;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  return { mean, ucl: mean + 3 * sd, lcl: mean - 3 * sd };
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/**
 * SPC individuals chart: measurements over time with centre line, control
 * limits (UCL/LCL) and optional spec limits (USL/LSL). Points outside the
 * control limits are drawn red — that is the signal a QC reader looks for.
 */
export function ControlChart({
  points,
  ucl,
  lcl,
  center,
  usl,
  lsl,
  unit,
  className = "aspect-auto h-64 w-full",
}: {
  points: ControlPoint[];
  ucl?: number;
  lcl?: number;
  center?: number;
  usl?: number;
  lsl?: number;
  unit?: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const auto = controlLimits(points.map((p) => p.value));
  const U = ucl ?? auto.ucl;
  const L = lcl ?? auto.lcl;
  const C = center ?? auto.mean;
  const config = { value: { label: unit ? t("ui.spc.measureUnit", { unit }) : t("ui.spc.measure"), color: "var(--chart-1)" } } satisfies ChartConfig;
  const values = points.map((p) => p.value).concat([U, L, usl ?? U, lsl ?? L]);
  const pad = (Math.max(...values) - Math.min(...values)) * 0.1 || 1;

  const renderDot = (raw: unknown) => {
    const props = raw as DotProps & { payload?: ControlPoint; index?: number };
    const v = props.payload?.value ?? 0;
    const out = v > U || v < L;
    return <Dot key={props.index} cx={props.cx} cy={props.cy} r={out ? 5 : 3} fill={out ? "var(--danger)" : "var(--color-value)"} stroke="none" />;
  };

  return (
    <ChartContainer config={config} className={className}>
      <LineChart data={points} margin={{ top: 12, right: 76, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} />
        <YAxis domain={[round(Math.min(...values) - pad), round(Math.max(...values) + pad)]} tickLine={false} axisLine={false} width={48} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ReferenceLine y={C} stroke="var(--muted-foreground)" label={{ value: `CL ${round(C)}`, position: "right", fontSize: 10, fill: "var(--muted-foreground)" }} />
        <ReferenceLine y={U} stroke="var(--warning)" strokeDasharray="5 4" label={{ value: `UCL ${round(U)}`, position: "right", fontSize: 10, fill: "var(--warning)" }} />
        <ReferenceLine y={L} stroke="var(--warning)" strokeDasharray="5 4" label={{ value: `LCL ${round(L)}`, position: "right", fontSize: 10, fill: "var(--warning)" }} />
        {usl !== undefined ? <ReferenceLine y={usl} stroke="var(--danger)" label={{ value: `USL ${usl}`, position: "right", fontSize: 10, fill: "var(--danger)" }} /> : null}
        {lsl !== undefined ? <ReferenceLine y={lsl} stroke="var(--danger)" label={{ value: `LSL ${lsl}`, position: "right", fontSize: 10, fill: "var(--danger)" }} /> : null}
        <Line dataKey="value" type="linear" stroke="var(--color-value)" strokeWidth={1.5} dot={renderDot} isAnimationActive={false} />
      </LineChart>
    </ChartContainer>
  );
}

export type ParetoItem = { label: string; count: number };

/**
 * Pareto of defects / downtime reasons: bars sorted descending plus the
 * cumulative-percentage line, with the 80% mark. The vital few are the bars
 * left of where the line crosses 80%.
 */
export function ParetoChart({ items, className = "aspect-auto h-72 w-full", countLabel }: { items: ParetoItem[]; className?: string; countLabel?: string }) {
  const { t } = useTranslation("common");
  const sorted = [...items].sort((a, b) => b.count - a.count);
  const total = sorted.reduce((s, i) => s + i.count, 0) || 1;
  let run = 0;
  const data = sorted.map((i) => {
    run += i.count;
    return { ...i, cumulative: Math.round((run / total) * 1000) / 10 };
  });
  const vitalIndex = data.findIndex((d) => d.cumulative >= 80);
  const config = {
    count: { label: countLabel ?? t("ui.pareto.count"), color: "var(--chart-1)" },
    cumulative: { label: t("ui.pareto.cumulative"), color: "var(--chart-3)" },
  } satisfies ChartConfig;

  return (
    <ChartContainer config={config} className={className}>
      <ComposedChart data={data} margin={{ top: 12, right: 8, bottom: 8, left: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} angle={-30} textAnchor="end" height={70} tick={{ fontSize: 11 }} />
        <YAxis yAxisId="l" tickLine={false} axisLine={false} width={36} />
        <YAxis yAxisId="r" orientation="right" domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tickLine={false} axisLine={false} width={40} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ReferenceLine yAxisId="r" y={80} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
        <Bar yAxisId="l" dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={d.label} fill={i <= vitalIndex ? "var(--color-count)" : "color-mix(in oklch, var(--color-count) 40%, transparent)"} />
          ))}
        </Bar>
        <Line yAxisId="r" dataKey="cumulative" type="monotone" stroke="var(--color-cumulative)" strokeWidth={2} dot={{ r: 3 }} />
      </ComposedChart>
    </ChartContainer>
  );
}
