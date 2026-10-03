import { useMemo, useState, type ReactNode } from "react";
import { flexRender, useTable } from "@tanstack/react-table";
import {
  columnVisibilityFeature,
  createCoreRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  metaHelper,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  type ColumnDef,
  type ColumnVisibilityState,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/table-core";
import { ArrowsDownUp } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { BulkActionBar, type BulkAction } from "./bulk-action-bar";
import { DataTablePagination, defaultPageSizeOptions } from "./data-table-pagination";
import { TableEmptyState, TableErrorState, TableLoadingState } from "./table-states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";

/**
 * The columns' own metadata.
 *
 * In v8 this was global declaration merging, which made every table in the
 * codebase share one `ColumnMeta` whether it wanted to or not. v9 carries the
 * type in the feature set instead, so it belongs to *this* table and travels
 * with it.
 */
export type DashboardColumnMeta = {
  /**
   * Drop the column below this breakpoint. Operational tables carry more
   * columns than a laptop can show — mark the supporting ones so narrow
   * screens keep the identifying and decision columns instead of scrolling.
   */
  hideBelow?: "sm" | "md" | "lg" | "xl";
  /**
   * Which edge the column's header **and** cells align to (L-09): text
   * `start`, figures `end`, a status or a flag `center`. The header follows
   * the cells — a right-aligned column of amounts under a left-aligned label
   * reads as two columns. Defaults to `start`.
   */
  align?: "start" | "center" | "end";
  /**
   * Hidden until the reader asks for it in table settings. For the supporting
   * columns past the five or six a table shows by default: they stay one
   * click away instead of crowding the ones people decide on. An explicit
   * `columnVisibility` entry for the column wins.
   */
  defaultHidden?: boolean;
};

/**
 * The features this product's tables use, declared once.
 *
 * v9 composes a table from feature modules rather than shipping every
 * feature to every table. Naming them here rather than per call site means
 * one place decides what an Ozwals table can do — and the bundle carries
 * only that.
 */
export const dashboardFeatures = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  coreRowModel: createCoreRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  columnMeta: metaHelper<DashboardColumnMeta>(),
});

/**
 * A column of a data table.
 *
 * Feature-parameterised types are v9's cost of admission; aliasing it here
 * keeps that cost in one file instead of in every `*-columns.tsx`.
 */
export type DataTableColumn<TData extends RowData, TValue = unknown> = ColumnDef<
  typeof dashboardFeatures,
  TData,
  TValue
>;

/** Column id TanStack will use — mirrors its own `accessorKey` fallback. */
export function dataTableColumnId<T extends RowData>(column: DataTableColumn<T>): string | null {
  if (column.id) return column.id;
  if ("accessorKey" in column && typeof column.accessorKey === "string") {
    return column.accessorKey;
  }
  return null;
}

/**
 * The visibility a table actually renders: each column's `meta.defaultHidden`
 * as the starting point, then whatever was chosen explicitly on top.
 *
 * Explicit choices stay **overrides** rather than a full map, so a URL or a
 * saved view carries only what someone changed — and a column that becomes
 * default-hidden later is not pinned open by a stale `true` nobody chose.
 */
export function resolveColumnVisibility<T extends RowData>(
  columns: DataTableColumn<T>[],
  visibility: ColumnVisibilityState | undefined,
): ColumnVisibilityState {
  const resolved: ColumnVisibilityState = {};
  for (const column of columns) {
    const id = dataTableColumnId(column);
    if (id && column.meta?.defaultHidden) resolved[id] = false;
  }
  return { ...resolved, ...visibility };
}

const alignClasses = {
  start: "",
  center: "text-center",
  end: "text-right",
} as const;

const headerAlignClasses = {
  start: "",
  center: "justify-center",
  // The sort glyph goes on the inner side, so the label's edge lines up with
  // the figures' edge underneath it.
  end: "flex-row-reverse",
} as const;

// Static class strings — Tailwind cannot see a class assembled at runtime.
/**
 * Container queries, not viewport breakpoints.
 *
 * A column has to drop when the *table's own box* is too narrow for it, and
 * that is not the same question as how wide the window is: docking a side
 * panel or pinning a sidebar takes hundreds of pixels away from the table
 * without the viewport changing at all. Keyed off `.table-frame`, the
 * columns drop whenever the space actually shrinks, whatever took it.
 */
const hideBelowClasses = {
  // Container sizes, mapped to the viewport breakpoints these used to name —
  // Tailwind's container scale is its own (`@lg` is 32rem, not 1024px), so
  // the names do not carry across.
  sm: "hidden @2xl:table-cell", // 672px
  md: "hidden @3xl:table-cell", // 768px
  lg: "hidden @5xl:table-cell", // 1024px
  xl: "hidden @7xl:table-cell", // 1280px
} as const;

export type DataTableProps<TData extends RowData> = {
  columns: DataTableColumn<TData>[];
  data: TData[];
  isLoading?: boolean;
  isError?: boolean;
  emptyState?: ReactNode;
  errorState?: ReactNode;
  onRowClick?: (row: TData) => void;
  getRowId?: (row: TData) => string;
  /**
   * The row whose detail is open beside the table (L-07) — a side peek, a
   * split view. Marked with `aria-selected` and a primary edge, which is a
   * different look from hover by design: the reader has to find the row they
   * opened after the pointer has moved on. Matched against `getRowId`.
   */
  selectedRowId?: string | null;
  /**
   * `false` shows every row, with no pagination bar — for a document's lines
   * or a short fixed list, where page two is a place nobody looks.
   */
  enablePagination?: boolean;
  pageSizeOptions?: number[];
  /** The initial page size, before the user changes it. */
  defaultPageSize?: number;
  /** Sticks the header to the top of the scroll container. */
  stickyHeader?: boolean;
  /** Drop the card frame when the table already sits inside one. */
  bordered?: boolean;
  /** Adds the checkbox column and the bulk bar. */
  enableSelection?: boolean;
  /**
   * The actions offered once rows are selected, as **descriptors** rather
   * than rendered buttons.
   *
   * Descriptors are what let the bar report eligibility for the page: an
   * action declares how many of the selection it is `eligible` for, and the
   * bar says so before it runs instead of the page reporting it afterwards.
   * A page handing over finished buttons cannot be helped with that, because
   * by then the decision has already been made.
   */
  bulkActions?: (context: { selectedRows: TData[]; clearSelection: () => void }) => BulkAction[];
  /** Controlled column visibility; omit to show every column. */
  columnVisibility?: ColumnVisibilityState;
  onColumnVisibilityChange?: (visibility: ColumnVisibilityState) => void;
  /**
   * Overridable copy. `packages/ui` is domain-agnostic and cannot depend on
   * any one app's i18n instance (each app owns its own `ensureI18n`
   * namespace), so this table ships English defaults and lets a call site
   * that needs another language pass its own `t()` output through here —
   * the same pattern `BulkActionBar`'s `labels` prop uses.
   */
  labels?: {
    selectAll?: string;
    selectRow?: string;
    noRecordsTitle?: string;
    noRecordsDescription?: string;
    selectedCount?: (count: number) => string;
  };
};

export function DataTable<TData extends RowData>({
  columns,
  data,
  isLoading = false,
  isError = false,
  emptyState,
  errorState,
  onRowClick,
  getRowId,
  selectedRowId,
  enablePagination = true,
  pageSizeOptions,
  defaultPageSize = 10,
  stickyHeader = false,
  bordered = true,
  enableSelection = false,
  bulkActions,
  columnVisibility,
  onColumnVisibilityChange,
  labels,
}: DataTableProps<TData>) {
  const text = {
    selectAll: "Select all",
    selectRow: "Select row",
    noRecordsTitle: "No records found",
    noRecordsDescription: "There is nothing to show yet.",
    selectedCount: (count: number) => `${count} selected on this page`,
    ...labels,
  };
  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const tableColumns = useMemo<DataTableColumn<TData>[]>(() => {
    if (!enableSelection) return columns;
    const selectionColumn: DataTableColumn<TData> = {
      id: "__select",
      enableSorting: false,
      header: ({ table }) => (
        <input
          type="checkbox"
          aria-label={text.selectAll}
          checked={table.getIsAllPageRowsSelected()}
          ref={(node) => {
            if (node) node.indeterminate = table.getIsSomePageRowsSelected();
          }}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
          className="size-4 cursor-pointer rounded border-border accent-primary"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label={text.selectRow}
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onChange={row.getToggleSelectedHandler()}
          // The row itself opens the detail view — a checkbox click must not.
          onClick={(event) => event.stopPropagation()}
          className="size-4 cursor-pointer rounded border-border accent-primary"
        />
      ),
    };
    return [selectionColumn, ...columns];
  }, [enableSelection, columns]);

  // A column that fills its parent: the rows scroll, the column headers and
  // the pagination do not. Inside a fixed-height card the page itself never
  // scrolls, which is what stops the pagination from stranding mid-page on a
  // short list.
  const frame = bordered
    ? "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface"
    : "flex min-h-0 min-w-0 flex-1 flex-col";

  // Uncontrolled visibility still honours `meta.defaultHidden`; a page that
  // controls it passes overrides and the defaults are merged in the same way.
  const [ownVisibility, setOwnVisibility] = useState<ColumnVisibilityState>({});
  const visibilityOverrides = columnVisibility ?? ownVisibility;
  const effectiveVisibility = useMemo(
    () => resolveColumnVisibility(columns, visibilityOverrides),
    [columns, visibilityOverrides],
  );

  const table = useTable({
    features: dashboardFeatures,
    data,
    columns: tableColumns,
    state: {
      sorting,
      rowSelection,
      columnVisibility: effectiveVisibility,
      // Without pagination the paginated row model would still cut at the
      // initial page size — ten rows, and the rest of a document's lines
      // silently missing. One page as long as the data is "no pagination".
      ...(enablePagination
        ? {}
        : { pagination: { pageIndex: 0, pageSize: Math.max(data.length, 1) } }),
    },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(effectiveVisibility) : updater;
      if (columnVisibility === undefined) setOwnVisibility(next);
      onColumnVisibilityChange?.(next);
    },
    enableRowSelection: enableSelection,
    getRowId,
    initialState: { pagination: { pageIndex: 0, pageSize: defaultPageSize } },
  });

  if (isLoading) {
    return (
      <div className={frame}>
        <TableLoadingState variant="table" />
      </div>
    );
  }

  if (isError) {
    return <div className={frame}>{errorState ?? <TableErrorState />}</div>;
  }

  if (data.length === 0) {
    return (
      <div className={frame}>
        {emptyState ?? (
          <TableEmptyState title={text.noRecordsTitle} description={text.noRecordsDescription} />
        )}
      </div>
    );
  }

  const selectedRows = table.getSelectedRowModel().rows.map((row) => row.original);
  const clearSelection = () => setRowSelection({});

  return (
    <div className={frame}>
      {enableSelection ? (
        <BulkActionBar
          count={selectedRows.length}
          actions={bulkActions?.({ selectedRows, clearSelection }) ?? []}
          onClear={clearSelection}
          className="rounded-none border-x-0 border-t-0"
          labels={{
            selected: text.selectedCount(selectedRows.length),
          }}
        />
      ) : null}

      <Table className="min-w-full" wrapperClassName="flex-1">
        <TableHeader
          className={cn(
            stickyHeader && [
              // The background goes on the cells too. A `<thead>` is not a
              // painted box the way a div is, so its own background can let
              // rows scroll visibly through a sticky header — the seam that
              // makes the column labels look sliced.
              "sticky z-raised bg-table-header [&_th]:bg-table-header",
              // Page offset above `md`, where the page is the scroller.
              "top-[var(--table-sticky-top)]",
              // Below `md` the wrapper takes `overflow-x`, which makes it a
              // scroll container — and a page offset measured inside one
              // lands the header hundreds of pixels down, in the middle of
              // the rows. There, the header sticks to the top of that box
              // instead.
              "max-md:top-0",
            ],
          )}
        >
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const meta = header.column.columnDef.meta;
                const align = meta?.align ?? "start";
                return (
                  <TableHead
                    key={header.id}
                    className={cn(
                      "whitespace-nowrap",
                      alignClasses[align],
                      meta?.hideBelow && hideBelowClasses[meta.hideBelow],
                    )}
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={cn(
                          // `flex w-full`, not `inline-flex`: an inline button
                          // sits at the start of the cell whatever the cell's
                          // `text-align` says, which is how a figures column
                          // ended up with its label on the wrong side.
                          "flex w-full cursor-pointer items-center gap-1.5 rounded-sm outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/20",
                          headerAlignClasses[align],
                        )}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <ArrowsDownUp className="size-3.5 shrink-0" />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => {
            const open = selectedRowId != null && row.id === selectedRowId;
            return (
              <TableRow
                key={row.id}
                onClick={() => onRowClick?.(row.original)}
                aria-selected={open || undefined}
                data-state={open ? "selected" : undefined}
                className={cn(
                  onRowClick && "cursor-pointer",
                  (open || row.getIsSelected()) && "bg-primary/10 hover:bg-primary/10",
                  // The edge is what separates "open" from "ticked for a bulk
                  // action" and from hover — colour alone is three shades of
                  // one tint.
                  open && "[&>td:first-child]:shadow-[inset_2px_0_0_var(--primary)]",
                )}
              >
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta;
                  return (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        meta?.align && alignClasses[meta.align],
                        meta?.hideBelow && hideBelowClasses[meta.hideBelow],
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {enablePagination ? (
        // Outside the scrolling body, so it sits at the bottom of the card
        // whether the list has four rows or four hundred.
        <DataTablePagination
          table={table}
          pageSizeOptions={pageSizeOptions ?? [...defaultPageSizeOptions]}
        />
      ) : null}
    </div>
  );
}
