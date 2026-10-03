import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { Label, PolarAngleAxis, PolarRadiusAxis, RadialBar, RadialBarChart } from "recharts";
import { cn } from "@ozwals/utils";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "../chart";

export type GaugeSegment = {
  id: string;
  label: string;
  value: number;
  /** CSS colour; defaults to `--chart-1`, `--chart-2`, … in order. */
  color?: string;
};

/**
 * Half-dial gauge. Segments stack left to right and the remainder up to `max`
 * is drawn as the empty track, so the arc is always the whole period and a 69
 * never fills the dial the way a 100 would.
 *
 *   <Gauge title="Skor departemen" value={72} max={100}
 *          segments={[{ id: "approved", label: "Disetujui", value: 72 },
 *                     { id: "pending", label: "Menunggu", value: 8 }]} />
 */
export function Gauge({
  title,
  subtitle,
  segments,
  max = 100,
  value,
  valueCaption,
  remainderLabel: remainderProp,
  footer,
  className,
}: {
  title?: string;
  subtitle?: string;
  segments: GaugeSegment[];
  max?: number;
  /** Centre figure. Defaults to the first segment's value. */
  value?: ReactNode;
  /** Line under the centre figure, e.g. "dari 100". */
  valueCaption?: string;
  remainderLabel?: string;
  footer?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const remainderLabel = remainderProp ?? t("ui.gauge.remainder");
  const used = segments.reduce((sum, s) => sum + Math.max(s.value, 0), 0);
  const remaining = Math.max(max - used, 0);
  const coloured = segments.map((s, i) => ({ ...s, color: s.color ?? `var(--chart-${(i % 5) + 1})` }));

  const config = Object.fromEntries([
    ...coloured.map((s) => [s.id, { label: s.label, color: s.color }]),
    ["__remaining", { label: remainderLabel, color: "var(--surface-muted)" }],
  ]) satisfies ChartConfig;

  const datum = Object.fromEntries([...coloured.map((s) => [s.id, s.value]), ["__remaining", remaining]]);
  const legend = [...coloured, { id: "__remaining", label: remainderLabel, value: remaining, color: "var(--surface-muted)" }];

  return (
    <div className={cn("flex flex-col rounded-[var(--radius-card)] border border-border bg-surface p-4", className)}>
      {title ? (
        <div>
          <p className="text-sm font-medium text-foreground">{title}</p>
          {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
      ) : null}

      <ChartContainer config={config} className="mx-auto aspect-square w-full max-w-[240px]">
        <RadialBarChart data={[datum]} startAngle={180} endAngle={0} innerRadius={80} outerRadius={110}>
          <PolarAngleAxis type="number" domain={[0, max]} tick={false} axisLine={false} />
          {[...coloured.map((s) => s.id), "__remaining"].map((key) => (
            <RadialBar
              key={key}
              dataKey={key}
              stackId="gauge"
              fill={`var(--color-${key})`}
              cornerRadius={5}
              className="stroke-transparent stroke-2"
            />
          ))}
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
          <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
            <Label
              content={({ viewBox }) => {
                if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) return null;
                return (
                  <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle">
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) - 16} className="fill-foreground text-2xl font-bold">
                      {value ?? coloured[0]?.value ?? "—"}
                    </tspan>
                    {valueCaption ? (
                      <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 4} className="fill-muted-foreground text-xs">
                        {valueCaption}
                      </tspan>
                    ) : null}
                  </text>
                );
              }}
            />
          </PolarRadiusAxis>
        </RadialBarChart>
      </ChartContainer>

      <ul className="-mt-24 space-y-1">
        {legend
          .filter((s) => s.value > 0)
          .map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span aria-hidden className="size-2 rounded-full border border-border" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="tabular-nums text-foreground">{s.value}</span>
            </li>
          ))}
      </ul>
      {footer ? <div className="mt-2 text-center text-sm">{footer}</div> : null}
    </div>
  );
}
