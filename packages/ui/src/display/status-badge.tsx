import { cn } from "@ozwals/utils";
import { Badge } from "../badge";
import type { StatusTone } from "../cells/status-tone";

export type StatusBadgeConfig = {
  label: string;
  tone: StatusTone;
};

export type StatusBadgeProps = {
  label: string;
  tone: StatusTone;
  /**
   * Plain words instead of a pill — for a column where most rows are in the
   * ordinary state ("Posted", "Active"), and forty identical badges would be
   * the loudest thing on the page. A non-neutral tone still colours the
   * words; only the pill goes.
   */
  quiet?: boolean;
};

const QUIET_TONE: Partial<Record<StatusTone, string>> = {
  success: "text-success-on-tint",
  warning: "text-warning-on-tint",
  danger: "text-danger-on-tint",
  info: "text-info-on-tint",
};

export function StatusBadge({ label, tone, quiet = false }: StatusBadgeProps) {
  if (quiet) {
    return (
      <span
        className={cn("text-sm", QUIET_TONE[tone] ?? "text-muted-foreground")}
        data-component="status-badge"
        data-tone={tone}
        data-quiet=""
      >
        {label}
      </span>
    );
  }
  /*
   * `data-component` is not decoration. The print stylesheet has to find every
   * status mark and give it a border, because a tint that carried meaning on
   * screen is white paper in mono (`L-12.7`) — and a stylesheet cannot ask a
   * React component what it is.
   */
  return (
    <Badge variant={tone} data-component="status-badge" data-tone={tone}>
      {label}
    </Badge>
  );
}
