import { useState, type ReactNode } from "react";
import { CaretDown, CaretRight } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { TableEmptyState } from "./table-states";

/**
 * A hierarchy with columns per node (`C-TreeTable`).
 *
 * `D-02`'s last row, and the one to reach for last. It is `C-Tree` plus data
 * beside each node — an org unit with headcount and cost, a bill of materials
 * with quantity and lead time, a chart of accounts with balances.
 *
 * The discipline that keeps it from becoming unusable: **a parent row's figures
 * are its own, not a roll-up**, unless the descriptor says otherwise. A tree
 * table that silently sums children is a table where the same number means two
 * different things at two depths, and nobody can tell which they are reading.
 * Where a roll-up is wanted, `aggregate` says so and the cell is marked — and
 * the roll-up is the caller's `sumDecimals` over the children, never a float.
 *
 * A financial statement is a tree whose subtotals come from the server
 * (`L-13`): gross profit, operating profit, the bottom line. `rowKind` marks
 * those rows so they read at their level — a section heading and a subtotal
 * in semibold, the result a step larger — while the figures carry their own
 * rules (`<Money rule="subtotal" />`).
 */

/**
 * `section` — a heading row over its accounts. `subtotal` — a sum of what is
 * above it. `result` — the bottom line.
 */
export type TreeRowKind = "section" | "subtotal" | "result";

const ROW_KIND_CLASS: Record<TreeRowKind, string> = {
  section: "font-semibold",
  subtotal: "font-semibold",
  result: "text-base font-semibold",
};

export type TreeColumn<Row> = {
  id: string;
  header: string;
  /** The node's own value. */
  cell: (row: Row) => ReactNode;
  /** A parent's value, when it is a roll-up rather than its own. */
  aggregate?: (children: Row[]) => ReactNode;
  numeric?: boolean;
  width?: number;
};

export type TreeRow<Row> = {
  id: string;
  data: Row;
  children?: TreeRow<Row>[];
};

export function TreeTable<Row>({
  rows,
  columns,
  defaultOpen = [],
  emptyLabel,
  rowKind,
  className,
}: {
  rows: TreeRow<Row>[];
  columns: TreeColumn<Row>[];
  defaultOpen?: string[];
  emptyLabel: string;
  /** The level of a row — a statement's section, subtotal or result. */
  rowKind?: (row: Row) => TreeRowKind | undefined;
  className?: string;
}) {
  const [open, setOpen] = useState<string[]>(defaultOpen);
  if (rows.length === 0) return <TableEmptyState title={emptyLabel} />;

  return (
    <div
      // A keyboard-scrollable region needs to be reachable by Tab.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="region"
      aria-label={emptyLabel}
      className={cn(
        "overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface",
        className,
      )}
      data-component="tree-table"
    >
      <table className="w-full text-sm">
        <thead className="bg-table-header">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                style={column.width ? { width: column.width } : undefined}
                className={cn("px-3 py-2 text-left font-medium", column.numeric && "text-right")}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Node
              key={row.id}
              row={row}
              depth={0}
              columns={columns}
              open={open}
              rowKind={rowKind}
              onToggle={(id) =>
                setOpen((current) =>
                  current.includes(id) ? current.filter((e) => e !== id) : [...current, id],
                )
              }
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function descendants<Row>(row: TreeRow<Row>): Row[] {
  return (row.children ?? []).flatMap((child) => [child.data, ...descendants(child)]);
}

function Node<Row>({
  row,
  depth,
  columns,
  open,
  rowKind,
  onToggle,
}: {
  row: TreeRow<Row>;
  depth: number;
  columns: TreeColumn<Row>[];
  open: string[];
  rowKind?: (row: Row) => TreeRowKind | undefined;
  onToggle: (id: string) => void;
}) {
  const hasChildren = Boolean(row.children?.length);
  const isOpen = open.includes(row.id);
  const kind = rowKind?.(row.data);

  return (
    <>
      <tr className={cn("border-t border-border", kind && ROW_KIND_CLASS[kind])} data-kind={kind}>
        {columns.map((column, index) => {
          // A parent shows its own value unless the column says it rolls up —
          // silently summing children is how one number comes to mean two
          // different things at two depths.
          const rollUp = hasChildren && column.aggregate;
          return (
            <td
              key={column.id}
              className={cn("px-3 py-2", column.numeric && "numeric text-right")}
              style={index === 0 ? { paddingLeft: `${depth * 1.25 + 0.75}rem` } : undefined}
            >
              {index === 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  {hasChildren ? (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => onToggle(row.id)}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      {isOpen ? (
                        <CaretDown className="size-3.5" />
                      ) : (
                        <CaretRight className="size-3.5" />
                      )}
                    </button>
                  ) : (
                    <span className="w-3.5 shrink-0" />
                  )}
                  {column.cell(row.data)}
                </span>
              ) : rollUp ? (
                <span
                  data-rollup=""
                  title="Total of the rows below"
                  className="underline decoration-dotted decoration-from-font underline-offset-4"
                >
                  {column.aggregate!(descendants(row))}
                </span>
              ) : (
                column.cell(row.data)
              )}
            </td>
          );
        })}
      </tr>
      {hasChildren && isOpen
        ? row.children!.map((child) => (
            <Node
              key={child.id}
              row={child}
              depth={depth + 1}
              columns={columns}
              open={open}
              rowKind={rowKind}
              onToggle={onToggle}
            />
          ))
        : null}
    </>
  );
}
