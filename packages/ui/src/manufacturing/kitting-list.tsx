import { useTranslation } from "react-i18next";
import { CheckCircle, Circle } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { ScanInput } from "../actions-inputs/scan-input";

export type KitLine = {
  id: string;
  code: string;
  name: string;
  location?: string;
  required: number;
  picked: number;
  uom: string;
};

/**
 * Material picking for one work order: scan a component (or tap the row) to
 * pick one more. Progress is shown overall and per line; an unknown or
 * over-picked scan is reported through `onError` rather than silently ignored.
 */
export function KittingList({
  lines,
  onPick,
  onError,
  scan = true,
  className,
}: {
  lines: KitLine[];
  onPick: (lineId: string, qty: number) => void;
  onError?: (message: string) => void;
  scan?: boolean;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const total = lines.reduce((s, l) => s + l.required, 0);
  const picked = lines.reduce((s, l) => s + Math.min(l.picked, l.required), 0);
  const pct = total ? Math.round((picked / total) * 100) : 0;

  const pickOne = (line: KitLine) => {
    if (line.picked >= line.required) {
      onError?.(t("ui.kit.complete", { name: line.name, qty: line.required, uom: line.uom }));
      return;
    }
    onPick(line.id, 1);
  };

  return (
    <div className={cn("space-y-3", className)}>
      {scan ? (
        <ScanInput
          label={t("ui.kit.scan")}
          hint={t("ui.kit.scanHint")}
          focusPolicy="idle"
          onScan={(code) => {
            const line = lines.find((l) => l.code.toLowerCase() === code.trim().toLowerCase());
            if (!line) onError?.(t("ui.kit.unknown", { code }));
            else pickOne(line);
          }}
        />
      ) : null}
      <div>
        <div className="flex justify-between text-sm">
          <span className="font-medium">{t("ui.kit.progress")}</span>
          <span className="tabular-nums text-muted-foreground">
            {picked} / {total} ({pct}%)
          </span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-muted">
          <div className={cn("h-full rounded-full transition-all", pct === 100 ? "bg-success" : "bg-primary")} style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
        {lines.map((l) => {
          const done = l.picked >= l.required;
          return (
            <li key={l.id}>
              <button type="button" onClick={() => pickOne(l)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-interactive-hover">
                {done ? <CheckCircle className="size-5 shrink-0 text-success" weight="fill" /> : <Circle className="size-5 shrink-0 text-muted-foreground" />}
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm font-medium", done && "text-muted-foreground line-through")}>{l.name}</span>
                  <span className="block font-mono text-xs text-muted-foreground">
                    {l.code}
                    {l.location ? ` · ${t("ui.kit.rack", { loc: l.location })}` : ""}
                  </span>
                </span>
                <span className={cn("tabular-nums text-sm font-semibold", done ? "text-success" : "text-foreground")}>
                  {l.picked}/{l.required} {l.uom}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
