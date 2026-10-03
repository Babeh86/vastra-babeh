import { useMemo, useState, type ReactNode } from "react";
import { CaretDown, CaretRight } from "@phosphor-icons/react";
import type { Decimal } from "@ozwals/types";
import {
  averageDecimals,
  cn,
  isZeroDecimal,
  maxDecimal,
  minDecimal,
  sumDecimals,
} from "@ozwals/utils";
import { TableEmptyState } from "./table-states";

/**
 * Grouping, subtotals and a grand total (`C-AnalyticalTable`).
 *
 * The thing this component exists to prevent is a page that adds up its own
 * columns. A subtotal is a **figure**, and `L-13` says figures come from the
 * server; but a report is also the one place where a client-side roll-up is
 * legitimate, because the grouping is a question the reader just asked and no
 * server round trip has happened yet.
 *
 * The way both can be true is that the aggregation is **declared, not written
 * inline**: each measure names its own function on the column descriptor, the
 * component applies it, and the result is marked as the client's when it is.
 * That keeps one place to look when a total is wrong, and one place to replace
 * when the server starts answering.
 *
 * The other rule the component enforces is that a subtotal row never lies about
 * what it covers. A group header states its own row count, because "Jakarta
 * 1.4B" over a filtered table is a different number from the one the reader
 * assumes.
 *
 * **Drill.** A measure cell can be opened. A report that shows a reader a
 * figure they did not expect and then makes them go and find the rows behind
 * it by hand is a report they stop trusting — the number is only an answer if
 * the evidence is one click away. Declared per table rather than per column: a
 * table where some figures open and others do not teaches the reader to stop
 * trying.
 *
 * **Decimal.** A measure may be a `Decimal` string — money and
 * quantities always are — and is then rolled up with exact decimal arithmetic
 * (`sumDecimals`, `averageDecimals`…), never through a float. A plain `number`
 * is only for what is genuinely a count or a score.
 */

/** A measure's value: a `Decimal` for money and quantities, a `number` for a count or a score. */
export type Measure = number | Decimal;

/** Where a figure sits — a row of its own, a group's subtotal, or the grand total. */
export type FigureLevel = "row" | "subtotal" | "total";

export type Aggregate = "sum" | "avg" | "min" | "max" | "count" | "none";

export type AnalyticalColumn<Row> = {
  id: string;
  header: string;
  /** The figure this column measures. Omit for a dimension column. */
  value?: (row: Row) => Measure;
  /** How rows roll up. `none` leaves the group cell blank rather than guessing. */
  aggregate?: Aggregate;
  /**
   * How a figure — a row's, a group's subtotal, the grand total — is drawn.
   * Measures only. `level` lets a subtotal carry its rule
   * (`<Money rule="subtotal" />`) and the grand total its double rule.
   */
  render?(value: Measure | null, row?: Row, level?: FigureLevel): ReactNode;
  /** Dimension columns render the row itself. */
  cell?: (row: Row) => ReactNode;
  numeric?: boolean;
  width?: number;
};

export type Grouping<Row> = {
  id: string;
  label: string;
  of: (row: Row) => string;
};

export function AnalyticalTable<Row>({
  rows,
  columns,
  groupings,
  activeGrouping,
  onGroupingChange,
  rowKey,
  emptyLabel,
  /** Says the figures are the client's roll-up rather than the server's. */
  computedHere = false,
  onDrill,
  labels,
  className,
}: {
  rows: Row[];
  columns: AnalyticalColumn<Row>[];
  groupings: Grouping<Row>[];
  activeGrouping: string;
  onGroupingChange: (id: string) => void;
  rowKey: (row: Row) => string;
  emptyLabel: string;
  computedHere?: boolean;
  /**
   * Open the rows behind a figure.
   *
   * `rows` is what the cell covers — one row for a leaf, the whole group for a
   * subtotal, everything for the grand total — so the caller never has to
   * re-derive which rows a number came from and cannot get it wrong.
   *
   * A report that shows a reader a figure they did not expect and then makes
   * them find the evidence by hand is a report they stop trusting.
   */
  onDrill?: (input: { rows: Row[]; column: AnalyticalColumn<Row>; label: string }) => void;
  labels?: Partial<Record<AnalyticalLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const grouping = groupings.find((entry) => entry.id === activeGrouping) ?? groupings[0];

  const groups = useMemo(() => {
    const buckets = new Map<string, Row[]>();
    for (const row of rows) {
      const key = grouping.of(row);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(row);
      else buckets.set(key, [row]);
    }
    return [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [rows, grouping]);

  if (rows.length === 0) return <TableEmptyState title={emptyLabel} />;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface",
        className,
      )}
      data-component="analytical-table"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <span className="text-xs text-muted-foreground">{text.groupBy}</span>
        {groupings.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={entry.id === grouping.id}
            onClick={() => {
              onGroupingChange(entry.id);
              // A new question is a new set of groups; carrying the old
              // collapsed keys over hides rows for reasons nobody can see.
              setCollapsed([]);
            }}
            className={cn(
              "rounded-[var(--radius-button)] px-2 py-1 text-xs transition-colors",
              entry.id === grouping.id
                ? "bg-primary/10 font-medium text-foreground"
                : "text-muted-foreground hover:bg-interactive-hover",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a
          keyboard-scrollable region needs to be reachable by Tab. */}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={text.groupBy}>
        <table className="w-full text-sm">
          <thead className="bg-table-header">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  style={column.width ? { width: column.width } : undefined}
                  className={cn("px-3 py-2 font-medium", column.numeric && "text-right")}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {groups.map(([key, groupRows]) => {
              const shut = collapsed.includes(key);
              return (
                <GroupBlock
                  key={key}
                  name={key}
                  rows={groupRows}
                  columns={columns}
                  rowKey={rowKey}
                  collapsed={shut}
                  countLabel={text.rowCount.replace("{count}", String(groupRows.length))}
                  onDrill={onDrill}
                  onToggle={() =>
                    setCollapsed((current) =>
                      current.includes(key)
                        ? current.filter((entry) => entry !== key)
                        : [...current, key],
                    )
                  }
                />
              );
            })}
          </tbody>

          <tfoot>
            <tr className="border-t-2 border-border bg-surface-muted font-semibold">
              {columns.map((column, index) => (
                <td key={column.id} className={cn("px-3 py-2.5", column.numeric && "text-right")}>
                  {index === 0 ? (
                    text.grandTotal
                  ) : column.value ? (
                    <Figure
                      value={column.render?.(aggregateOf(rows, column), undefined, "total")}
                      onOpen={
                        onDrill && isSomething(aggregateOf(rows, column))
                          ? () => onDrill({ rows, column, label: text.grandTotal })
                          : undefined
                      }
                    />
                  ) : null}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      {computedHere ? (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          {text.computedHere}
        </p>
      ) : null}
    </div>
  );
}

function GroupBlock<Row>({
  name,
  rows,
  columns,
  rowKey,
  collapsed,
  countLabel,
  onToggle,
  onDrill,
}: {
  name: string;
  rows: Row[];
  columns: AnalyticalColumn<Row>[];
  rowKey: (row: Row) => string;
  collapsed: boolean;
  countLabel: string;
  onToggle: () => void;
  onDrill?: (input: { rows: Row[]; column: AnalyticalColumn<Row>; label: string }) => void;
}) {
  return (
    <>
      <tr className="border-t border-border bg-surface-muted/60 font-medium">
        {columns.map((column, index) => (
          <td key={column.id} className={cn("px-3 py-2", column.numeric && "text-right")}>
            {index === 0 ? (
              <button
                type="button"
                onClick={onToggle}
                aria-expanded={!collapsed}
                className="inline-flex items-center gap-1.5 hover:text-primary"
              >
                {collapsed ? <CaretRight className="size-3" /> : <CaretDown className="size-3" />}
                {name}
                {/* What the subtotal covers, on the subtotal. "Jakarta 1.4B"
                    over a filtered table is a different number from the one
                    the reader assumes. */}
                <span className="font-normal text-muted-foreground">{countLabel}</span>
              </button>
            ) : column.value ? (
              <Figure
                value={column.render?.(aggregateOf(rows, column), undefined, "subtotal")}
                onOpen={
                  onDrill && isSomething(aggregateOf(rows, column))
                    ? () => onDrill({ rows, column, label: name })
                    : undefined
                }
              />
            ) : null}
          </td>
        ))}
      </tr>

      {collapsed
        ? null
        : rows.map((row) => (
            <tr key={rowKey(row)} className="border-t border-border/60">
              {columns.map((column, index) => (
                <td
                  key={column.id}
                  className={cn("px-3 py-2", index === 0 && "pl-8", column.numeric && "text-right")}
                >
                  {column.value ? (
                    <Figure
                      value={column.render?.(column.value(row), row, "row")}
                      onOpen={
                        onDrill && isSomething(column.value(row))
                          ? () => onDrill({ rows: [row], column, label: rowKey(row) })
                          : undefined
                      }
                    />
                  ) : (
                    (column.cell?.(row) ?? null)
                  )}
                </td>
              ))}
            </tr>
          ))}
    </>
  );
}

/**
 * A figure, opened or not.
 *
 * A zero is never a link: there is nothing behind it, and a clickable nothing
 * is a promise the report cannot keep.
 */
function Figure({ value, onOpen }: { value: ReactNode; onOpen?: () => void }) {
  if (!onOpen) return <>{value}</>;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="underline-offset-2 hover:text-primary hover:underline"
    >
      {value}
    </button>
  );
}

/** Zero — at any scale, as a number or as decimal text — is nothing to open. */
function isSomething(value: Measure | null): boolean {
  if (value === null) return false;
  return typeof value === "number" ? value !== 0 : !isZeroDecimal(value);
}

/**
 * The roll-up, applied from the column's own declaration.
 *
 * Kept as a named function rather than written at each call site so there is
 * one place to look when a subtotal is wrong, and one place to replace when
 * the server starts answering. Decimal measures are rolled up exactly; only a
 * column whose every value is a `number` (a count, a score) uses float
 * arithmetic.
 */
function aggregateOf<Row>(rows: Row[], column: AnalyticalColumn<Row>): Measure | null {
  if (!column.value || column.aggregate === "none") return null;
  const values = rows.map(column.value);
  if (values.length === 0) return null;
  const kind = column.aggregate ?? "sum";
  if (kind === "count") return values.length;

  if (values.every((value): value is number => typeof value === "number")) {
    return aggregateNumbers(values, kind);
  }
  const text = values.map((value) => String(value));
  switch (kind) {
    case "avg":
      return averageDecimals(text);
    case "min":
      return minDecimal(text);
    case "max":
      return maxDecimal(text);
    default:
      return sumDecimals(text);
  }
}

function aggregateNumbers(values: number[], kind: Aggregate): number {
  switch (kind) {
    case "avg":
      return Math.round(values.reduce((running, value) => running + value, 0) / values.length);
    case "min":
      return Math.min(...values);
    case "max":
      return Math.max(...values);
    default:
      return values.reduce((running, value) => running + value, 0);
  }
}

type AnalyticalLabel = "computedHere" | "grandTotal" | "groupBy" | "rowCount";

const DEFAULT_LABELS: Record<AnalyticalLabel, string> = {
  computedHere: "Subtotals are calculated in the browser from the rows loaded above.",
  grandTotal: "Grand total",
  groupBy: "Group by",
  rowCount: "({count})",
};
