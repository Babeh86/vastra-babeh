import { useRef, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowsDownUp } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { TableEmptyState } from "./table-states";

/**
 * A lot of rows, all the same shape (`C-GridTable`).
 *
 * `C-DataTable` renders every row it is given. That is the right trade below
 * `D-02`'s threshold — flexible cells, responsive collapse, no fixed heights —
 * and the wrong one above it, where the browser is laying out thousands of DOM
 * nodes nobody will look at. This component renders only the rows in view.
 *
 * The cost of virtualizing is what makes it a **separate component** rather
 * than a flag on the other one:
 *
 * - **Row height is fixed and declared.** A virtualizer has to know how tall a
 *   row is before it renders it. Cells that wrap, grow, or contain a chart do
 *   not belong here.
 * - **Columns do not reflow.** Widths are given in the descriptor and hold at
 *   every viewport; the container scrolls sideways instead. A grid that
 *   rearranges itself while you scroll is unreadable.
 * - **It cannot be printed.** Only the rendered window exists, so a printed
 *   document goes through the print path, never a screen grab of this.
 *
 * Making those a flag on `C-DataTable` would mean every caller has to know
 * which half of the component they are in.
 */

export type GridColumn<Row> = {
  id: string;
  header: string;
  /** Fixed width in pixels. The grid does not reflow (`D-02`). */
  width: number;
  cell: (row: Row) => ReactNode;
  numeric?: boolean;
  onSort?: () => void;
  sorted?: "asc" | "desc" | false;
};

export function GridTable<Row>({
  rows,
  columns,
  rowKey,
  /** Fixed, and the virtualizer depends on it being true. */
  rowHeight = 36,
  /** How tall the scroll window is. */
  height = 480,
  onRowClick,
  emptyLabel,
  /** Rows rendered beyond the window, to cover fast scrolling. */
  overscan = 8,
  labels,
  className,
}: {
  rows: Row[];
  columns: GridColumn<Row>[];
  rowKey: (row: Row) => string;
  rowHeight?: number;
  height?: number;
  onRowClick?: (row: Row) => void;
  emptyLabel: string;
  overscan?: number;
  labels?: Partial<Record<GridLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const scrollRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan,
  });

  const totalWidth = columns.reduce((sum, column) => sum + column.width, 0);
  const items = virtualizer.getVirtualItems();

  if (rows.length === 0) {
    return <TableEmptyState title={emptyLabel} />;
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface",
        className,
      )}
      data-component="grid-table"
    >
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a
          keyboard-scrollable region needs to be reachable by Tab even though
          it has no single interactive role of its own. */}
      <div ref={scrollRef} tabIndex={0} className="overflow-auto" style={{ height }}>
        {/* `role="grid"` is not optional decoration: `row`, `columnheader` and
            `gridcell` all require a grid or table ancestor, and without one a
            screen reader has a pile of roles with nothing to place them in.
            `aria-rowcount` is the *total*, so it announces "row 4,812 of
            10,000" rather than the window's own index. */}
        <div
          role="grid"
          aria-rowcount={rows.length}
          aria-colcount={columns.length}
          style={{ width: totalWidth, minWidth: "100%" }}
        >
          {/* The header is sticky inside the scroller rather than on the page:
              this container is the scroll context, so a page-level sticky top
              would measure against the wrong box and park mid-grid. */}
          <div
            role="row"
            className="sticky top-0 z-raised flex border-b border-border bg-table-header"
          >
            {columns.map((column) => (
              <div
                key={column.id}
                role="columnheader"
                aria-sort={
                  column.sorted === "asc"
                    ? "ascending"
                    : column.sorted === "desc"
                      ? "descending"
                      : column.onSort
                        ? "none"
                        : undefined
                }
                style={{ width: column.width }}
                className={cn(
                  "shrink-0 px-3 py-2 text-sm font-medium",
                  column.numeric && "text-right",
                )}
              >
                {column.onSort ? (
                  <button
                    type="button"
                    onClick={column.onSort}
                    className="inline-flex items-center gap-1 hover:text-primary"
                  >
                    {column.header}
                    <ArrowsDownUp
                      className={cn("size-3", !column.sorted && "opacity-40")}
                      aria-hidden
                    />
                  </button>
                ) : (
                  column.header
                )}
              </div>
            ))}
          </div>

          <div role="rowgroup" style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {items.map((item) => {
              const row = rows[item.index];
              return (
                <div
                  key={rowKey(row)}
                  role="row"
                  aria-rowindex={item.index + 1}
                  data-index={item.index}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    "absolute left-0 flex w-full border-b border-border/60",
                    onRowClick && "cursor-pointer hover:bg-table-row-hover",
                  )}
                  style={{ height: item.size, transform: `translateY(${item.start}px)` }}
                >
                  {columns.map((column) => (
                    <div
                      key={column.id}
                      role="gridcell"
                      style={{ width: column.width }}
                      className={cn(
                        "flex shrink-0 items-center px-3 text-sm",
                        // Truncation, not wrapping: a row that grows is a row
                        // the virtualizer measured wrong.
                        "truncate-safe",
                        column.numeric && "justify-end",
                      )}
                    >
                      {column.cell(row)}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
        {text.rowCount.replace("{count}", String(rows.length))}
        {" · "}
        {text.rendered.replace("{rendered}", String(items.length))}
      </div>
    </div>
  );
}

type GridLabel = "rendered" | "rowCount";

const DEFAULT_LABELS: Record<GridLabel, string> = {
  rendered: "{rendered} in the DOM",
  rowCount: "{count} rows",
};
