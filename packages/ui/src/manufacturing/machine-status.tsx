import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { cn } from "@ozwals/utils";

export type MachineState = "running" | "idle" | "setup" | "down" | "maintenance" | "offline";

/** Visual style per state; the label is `common:ui.machine.<state>`. */
export const MACHINE_STATE: Record<MachineState, { dot: string; tile: string; bar: string }> = {
  running: { dot: "bg-success", tile: "border-success/50 bg-success/8", bar: "bg-success" },
  idle: { dot: "bg-warning", tile: "border-warning/50 bg-warning/8", bar: "bg-warning" },
  setup: { dot: "bg-info", tile: "border-info/50 bg-info/8", bar: "bg-info" },
  down: { dot: "bg-danger", tile: "border-danger bg-danger/10", bar: "bg-danger" },
  maintenance: { dot: "bg-[var(--tone-violet-fg)]", tile: "border-[var(--tone-violet-fg)]/50 bg-[var(--tone-violet-bg)]", bar: "bg-[var(--tone-violet-fg)]" },
  offline: { dot: "bg-muted-foreground", tile: "border-border bg-surface-muted", bar: "bg-muted-foreground/50" },
};

export type Machine = {
  id: string;
  code: string;
  name: string;
  workCenter?: string;
  state: MachineState;
  /** ISO time the current state started — drives the live "for 12m" counter. */
  since: string;
  workOrder?: string;
  product?: string;
  /** 0..100 */
  oee?: number;
  output?: number;
  target?: number;
  reason?: string;
};

function useElapsed(since: string) {
  const { t } = useTranslation("common");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const mins = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60_000));
  return mins >= 60 ? t("ui.machine.hm", { h: Math.floor(mins / 60), m: mins % 60 }) : t("ui.machine.m", { m: mins });
}

/** One machine at a glance: state colour, time in state, current order, output vs target. */
export function MachineStatusTile({ machine, size = "default", onClick }: { machine: Machine; size?: "default" | "large"; onClick?: () => void }) {
  const { t } = useTranslation("common");
  const s = MACHINE_STATE[machine.state];
  const elapsed = useElapsed(machine.since);
  const large = size === "large";
  const pct = machine.target ? Math.min(100, Math.round(((machine.output ?? 0) / machine.target) * 100)) : null;
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn("flex flex-col rounded-[var(--radius-card)] border-2 p-4 text-left", s.tile, onClick && "transition-shadow hover:shadow-raised")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={cn("font-mono text-muted-foreground", large ? "text-sm" : "text-xs")}>{machine.code}</p>
          <p className={cn("truncate font-semibold text-foreground", large ? "text-2xl" : "text-sm")}>{machine.name}</p>
        </div>
        <span className={cn("flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-2 py-0.5 font-semibold", large ? "text-base" : "text-xs")}>
          <span className={cn("size-2 rounded-full", s.dot, machine.state === "running" && "animate-pulse")} />
          {t(`ui.machine.${machine.state}`)}
        </span>
      </div>
      <p className={cn("mt-1 tabular-nums text-muted-foreground", large ? "text-base" : "text-xs")}>
        {t("ui.machine.since", { elapsed })}
        {machine.reason ? ` · ${machine.reason}` : ""}
      </p>
      {machine.workOrder ? (
        <p className={cn("mt-2 truncate text-foreground", large ? "text-lg" : "text-xs")}>
          <span className="font-mono">{machine.workOrder}</span>
          {machine.product ? ` · ${machine.product}` : ""}
        </p>
      ) : null}
      {pct !== null ? (
        <div className="mt-auto pt-3">
          <div className={cn("flex justify-between tabular-nums", large ? "text-base" : "text-xs")}>
            <span>
              {machine.output ?? 0} / {machine.target}
            </span>
            {machine.oee !== undefined ? <span className="font-semibold">OEE {machine.oee}%</span> : null}
          </div>
          <div className={cn("mt-1 overflow-hidden rounded-full bg-surface", large ? "h-3" : "h-1.5")}>
            <div className={cn("h-full rounded-full", s.bar)} style={{ width: `${pct}%` }} />
          </div>
        </div>
      ) : null}
    </Tag>
  );
}

/** Responsive grid of machine tiles, with a state legend and counts. */
export function MachineStatusGrid({
  machines,
  size = "default",
  onSelect,
  className,
}: {
  machines: Machine[];
  size?: "default" | "large";
  onSelect?: (m: Machine) => void;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const counts = machines.reduce<Partial<Record<MachineState, number>>>((acc, m) => ({ ...acc, [m.state]: (acc[m.state] ?? 0) + 1 }), {});
  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap gap-3 text-sm">
        {(Object.keys(MACHINE_STATE) as MachineState[])
          .filter((k) => counts[k])
          .map((k) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-full", MACHINE_STATE[k].dot)} />
              {t(`ui.machine.${k}`)} <span className="font-semibold tabular-nums">{counts[k]}</span>
            </span>
          ))}
      </div>
      <div className={cn("grid gap-3", size === "large" ? "grid-cols-2 xl:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4")}>
        {machines.map((m) => (
          <MachineStatusTile key={m.id} machine={m} size={size} onClick={onSelect ? () => onSelect(m) : undefined} />
        ))}
      </div>
    </div>
  );
}
