import { getFormatterConfig } from "@ozwals/utils";
import { cn } from "@ozwals/utils";

/** A small calendar-page tile (month over day) that leads a dated list row. */
export function DateTile({ date, className }: { date: string | Date; className?: string }) {
  const value = typeof date === "string" ? new Date(date) : date;
  const { locale, timeZone } = getFormatterConfig();
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone }).format(value);
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", timeZone }).format(value);

  return (
    <div className={cn("grid w-12 shrink-0 overflow-hidden rounded-lg border border-border text-center", className)}>
      <span className="bg-surface-muted py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {month}
      </span>
      <span className="py-1 text-lg font-semibold leading-none tabular-nums">{day}</span>
    </div>
  );
}
