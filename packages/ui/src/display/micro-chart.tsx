import { cn } from "@ozwals/utils";

/**
 * A shape small enough to sit in a row (`C-MicroChart`).
 *
 * Not a small chart — a different thing. There are no axes, no legend, no
 * tooltip and no gridlines, because at this size every one of them costs more
 * than it explains. What it carries is **direction and shape**, and the number
 * that matters is written next to it in words.
 *
 * The rule: a micro chart is never the only place a figure appears. If the
 * reader has to measure a 60-pixel sparkline to answer the question, the answer
 * belonged in a column.
 */

export function Sparkline({
  values,
  width = 72,
  height = 20,
  label,
  tone = "default",
  className,
}: {
  values: number[];
  width?: number;
  height?: number;
  /** What it shows, for anyone who cannot see it. Required. */
  label: string;
  tone?: "default" | "success" | "danger";
  className?: string;
}) {
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const points = values
    .map((value, index) => `${index * step},${height - ((value - min) / span) * height}`)
    .join(" ");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className={cn("overflow-visible", className)}
      data-component="sparkline"
    >
      <polyline
        points={points}
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn(
          tone === "success" && "stroke-success",
          tone === "danger" && "stroke-danger",
          tone === "default" && "stroke-[var(--chart-1)]",
        )}
      />
      {/* The last point, because "where it ended" is the one thing a reader
          actually takes from a shape this size. */}
      <circle
        cx={(values.length - 1) * step}
        cy={height - ((values[values.length - 1] - min) / span) * height}
        r={2}
        className={cn(
          tone === "success" && "fill-success",
          tone === "danger" && "fill-danger",
          tone === "default" && "fill-[var(--chart-1)]",
        )}
      />
    </svg>
  );
}
