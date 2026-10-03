import { useTranslation } from "react-i18next";
import { Area, AreaChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "../chart";

export type TargetChartPoint = {
  label: string;
  value: number;
};

/** Short axis labels (`1,2jt`, `713rb`) so the chart keeps its height for the line. */
export function compactNumber(value: number): string {
  const round = (v: number) => Math.round(v * 10) / 10;
  if (Math.abs(value) >= 1_000_000_000) return `${round(value / 1_000_000_000)}M`;
  if (Math.abs(value) >= 1_000_000) return `${round(value / 1_000_000)}jt`;
  if (Math.abs(value) >= 1_000) return `${round(value / 1_000)}rb`;
  return String(round(value));
}

/**
 * Realisasi vs target: one series drawn in its own unit with the commitment as
 * a dashed line across it, so the gap is the story. Use one per target rather
 * than one combined chart — a shared axis forces everything into percentages.
 */
export function TargetChart({
  id,
  target,
  unit,
  points,
  emptyLabel,
  seriesLabel,
  formatTick = compactNumber,
  className = "mt-3 aspect-auto h-28 w-full",
}: {
  /** Keys the gradient, which must be unique in the document. */
  id: string;
  target: number | null;
  unit?: string | null;
  points: TargetChartPoint[];
  emptyLabel?: string;
  seriesLabel?: string;
  formatTick?: (value: number) => string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  if (points.length === 0) {
    return (
      <p className="mt-3 rounded-[var(--radius-card)] bg-surface-muted px-3 py-2 text-xs text-muted-foreground">
        {emptyLabel ?? t("ui.target.empty")}
      </p>
    );
  }

  const config = { value: { label: seriesLabel ?? t("ui.target.series"), color: "var(--chart-1)" } } satisfies ChartConfig;
  const highest = Math.max(...points.map((p) => p.value), target ?? 0);

  return (
    <ChartContainer config={config} className={className}>
      <AreaChart data={points} margin={{ top: 6, right: 4, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={44}
          domain={[0, Math.ceil(highest * 1.1)]}
          tickFormatter={(v: number) => formatTick(v)}
        />
        {target !== null ? (
          <ReferenceLine
            y={target}
            stroke="var(--success)"
            strokeDasharray="4 4"
            label={{
              value: `${formatTick(target)}${unit ? ` ${unit}` : ""}`,
              position: "insideTopRight",
              fill: "var(--success)",
              fontSize: 10,
            }}
          />
        ) : null}
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area dataKey="value" type="monotone" stroke="var(--color-value)" strokeWidth={2} fill={`url(#fill-${id})`} dot={{ r: 3 }} />
      </AreaChart>
    </ChartContainer>
  );
}
