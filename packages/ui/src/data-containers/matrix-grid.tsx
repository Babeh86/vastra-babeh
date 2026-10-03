import { useTranslation } from "react-i18next";
import { memo, type ReactNode } from "react";
import { cn } from "@ozwals/utils";

export type MatrixColumn = {
  key: string;
  /** Small line above the main label — e.g. weekday "Sen". */
  caption?: ReactNode;
  label: ReactNode;
  title?: string;
  /** Tints the whole column header — weekends, holidays, closed days. */
  tone?: "default" | "muted" | "danger";
};

export type MatrixRow = {
  key: string;
  label: ReactNode;
  sublabel?: ReactNode;
};

export type MatrixCellTone = "neutral" | "success" | "warning" | "danger" | "info" | "muted" | "empty";

const CELL_TONE: Record<MatrixCellTone, string> = {
  empty: "text-muted-foreground hover:bg-surface-muted",
  neutral: "bg-surface-muted text-foreground hover:bg-interactive-hover",
  muted: "bg-surface-muted text-muted-foreground hover:bg-surface-muted/80",
  success: "bg-success/12 text-success hover:bg-success/20",
  warning: "bg-warning/18 text-warning-foreground hover:bg-warning/25",
  danger: "bg-danger/12 text-danger hover:bg-danger/20",
  info: "bg-info/14 text-info hover:bg-info/22",
};

export type MatrixCell = {
  content: ReactNode;
  tone?: MatrixCellTone;
  /** Accessible label + tooltip, e.g. "Budi, 3 Okt: Terlambat 12 menit". */
  label?: string;
};

/**
 * Rows × columns grid — attendance per day, shift schedule, room occupancy,
 * stock per warehouse. Header row, first column and total column stay sticky
 * while the grid scrolls both ways. Each cell is a button when `onCellClick`
 * is given.
 *
 *   <MatrixGrid rows={employees} columns={days}
 *     cell={(r, c) => ({ content: <Check />, tone: "success", label: "Hadir" })}
 *     total={(r) => 21} onCellClick={(r, c) => open(r.key, c.key)} />
 */
export const MatrixGrid = memo(function MatrixGrid({
  rows,
  columns,
  cell,
  total,
  onCellClick,
  rowHeader,
  totalHeader,
  className,
}: {
  rows: MatrixRow[];
  columns: MatrixColumn[];
  cell: (row: MatrixRow, column: MatrixColumn) => MatrixCell | null;
  total?: (row: MatrixRow) => ReactNode;
  onCellClick?: (row: MatrixRow, column: MatrixColumn) => void;
  rowHeader?: ReactNode;
  totalHeader?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation("common");
  return (
    <div className={cn("max-h-[calc(100vh-17rem)] overflow-auto rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-40 min-w-56 border-b border-r border-border bg-surface-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground">
              {rowHeader ?? t("ui.matrix.name")}
            </th>
            {columns.map((col) => (
              <th
                key={col.key}
                title={col.title}
                className={cn(
                  "sticky top-0 z-30 h-14 w-12 min-w-12 border-b border-r border-border bg-surface-muted px-1 text-center",
                  col.tone === "danger" && "bg-danger/10 text-danger",
                  col.tone === "muted" && "text-muted-foreground",
                )}
              >
                {col.caption ? <span className="block text-[10px] font-medium uppercase">{col.caption}</span> : null}
                <span className="text-sm font-semibold">{col.label}</span>
              </th>
            ))}
            {total ? (
              <th className="sticky right-0 top-0 z-40 min-w-16 border-b border-l border-border bg-surface-muted px-2 text-center text-xs font-medium text-muted-foreground">
                {totalHeader ?? t("ui.matrix.total")}
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="group transition-colors hover:bg-surface-muted/70">
              <td className="sticky left-0 z-20 border-b border-r border-border bg-surface px-3 py-2 group-hover:bg-surface-muted/70">
                <div className="font-medium">{row.label}</div>
                {row.sublabel ? <div className="text-xs text-muted-foreground">{row.sublabel}</div> : null}
              </td>
              {columns.map((col) => {
                const c = cell(row, col);
                const tone = CELL_TONE[c?.tone ?? "empty"];
                const inner = "inline-flex size-8 items-center justify-center rounded-md text-xs [&_svg]:size-4";
                return (
                  <td key={col.key} className="h-12 w-12 min-w-12 border-b border-r border-border p-1 text-center">
                    {onCellClick ? (
                      <button
                        type="button"
                        aria-label={c?.label}
                        title={c?.label}
                        onClick={() => onCellClick(row, col)}
                        className={cn(inner, "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40", tone)}
                      >
                        {c?.content}
                      </button>
                    ) : (
                      <span title={c?.label} className={cn(inner, tone)}>
                        {c?.content}
                      </span>
                    )}
                  </td>
                );
              })}
              {total ? (
                <td className="sticky right-0 z-20 border-b border-l border-border bg-surface px-2 text-center font-semibold tabular-nums group-hover:bg-surface-muted/70">
                  {total(row)}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
