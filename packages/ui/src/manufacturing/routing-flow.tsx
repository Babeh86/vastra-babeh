import { useTranslation } from "react-i18next";
import { CheckCircle, CircleNotch, PauseCircle, Circle, WarningCircle } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";

export type OperationStatus = "pending" | "ready" | "running" | "paused" | "done" | "blocked";

export type RoutingOperation = {
  id: string;
  /** e.g. "10", "20" — routing step number. */
  seq: string;
  name: string;
  workCenter: string;
  status: OperationStatus;
  /** Quantities as plain numbers — counts of units, not money. */
  qtyIn: number;
  qtyGood: number;
  qtyReject: number;
  /** Standard vs actual minutes, optional. */
  stdMinutes?: number;
  actualMinutes?: number;
  operator?: string;
};

const STATUS: Record<OperationStatus, { cls: string; Icon: typeof Circle }> = {
  pending: { cls: "text-muted-foreground border-border", Icon: Circle },
  ready: { cls: "text-info border-info/40", Icon: Circle },
  running: { cls: "text-primary border-primary", Icon: CircleNotch },
  paused: { cls: "text-warning border-warning/50", Icon: PauseCircle },
  done: { cls: "text-success border-success/50", Icon: CheckCircle },
  blocked: { cls: "text-danger border-danger/50", Icon: WarningCircle },
};

/**
 * A work order's routing as a chain of operations — Cutting → Bending →
 * Welding → Painting → Assembly — each with its own in / good / reject counts
 * and progress bar. Shows where the order is and where units are lost.
 */
export function RoutingFlow({
  operations,
  target,
  onSelect,
  selectedId,
  className,
}: {
  operations: RoutingOperation[];
  /** Order quantity; drives each operation's progress bar. */
  target: number;
  onSelect?: (op: RoutingOperation) => void;
  selectedId?: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  return (
    <ol className={cn("flex gap-2 overflow-x-auto pb-1", className)}>
      {operations.map((op, i) => {
        const s = STATUS[op.status];
        const pct = target > 0 ? Math.min(100, Math.round((op.qtyGood / target) * 100)) : 0;
        const Tag = onSelect ? "button" : "div";
        return (
          <li key={op.id} className="flex items-center gap-2">
            <Tag
              type={onSelect ? "button" : undefined}
              onClick={onSelect ? () => onSelect(op) : undefined}
              className={cn(
                "w-48 shrink-0 rounded-[var(--radius-card)] border-2 bg-surface p-3 text-left transition-colors",
                s.cls,
                onSelect && "hover:bg-interactive-hover",
                selectedId === op.id && "ring-2 ring-primary/40",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">OP {op.seq}</span>
                <span className="flex items-center gap-1 text-xs font-medium">
                  <s.Icon className={cn("size-3.5", op.status === "running" && "animate-spin")} weight="bold" />
                  {t(`ui.op.${op.status}`)}
                </span>
              </div>
              <p className="mt-1 truncate text-sm font-semibold text-foreground">{op.name}</p>
              <p className="truncate text-xs text-muted-foreground">{op.workCenter}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-1 text-center text-[11px]">
                <div>
                  <dt className="text-muted-foreground">{t("ui.op.in")}</dt>
                  <dd className="font-semibold tabular-nums text-foreground">{op.qtyIn}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t("ui.op.good")}</dt>
                  <dd className="font-semibold tabular-nums text-success">{op.qtyGood}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t("ui.op.reject")}</dt>
                  <dd className={cn("font-semibold tabular-nums", op.qtyReject > 0 ? "text-danger" : "text-foreground")}>{op.qtyReject}</dd>
                </div>
              </dl>
              {op.stdMinutes !== undefined ? (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {t("ui.op.minutes", { actual: op.actualMinutes ?? 0, std: op.stdMinutes })}
                  {op.operator ? ` · ${op.operator}` : ""}
                </p>
              ) : null}
            </Tag>
            {i < operations.length - 1 ? <span aria-hidden className="text-muted-foreground">→</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
