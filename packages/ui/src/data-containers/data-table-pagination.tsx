import type { RowData } from "@tanstack/table-core";
import type { ReactTable } from "@tanstack/react-table";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { Button } from "../button";
import { Text } from "../typography";
import { cn } from "@ozwals/utils";
import { pageSizeOptions as defaultPageSizeOptions } from "../list-view/table-preferences-store";
import type { dashboardFeatures } from "./data-table";

/**
 * Pilihan ukuran halaman, dari satu daftar di seluruh monorepo.
 * Sumbernya `list-view/table-preferences-store`, tempat preferensi tabel hidup.
 */
export { defaultPageSizeOptions };

// Build the visible page list: first, last, and a window around the current
// page, with "…" gaps. Example for 10 pages at page 5: [1, "…", 4, 5, 6, "…", 10]
function pageItems(current: number, total: number): (number | "…")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const items: (number | "…")[] = [];
  let prev = 0;
  for (const page of sorted) {
    if (page - prev === 2) items.push(prev + 1);
    else if (page - prev > 2) items.push("…");
    items.push(page);
    prev = page;
  }
  return items;
}

export function DataTablePagination<TData extends RowData>({
  table,
  pageSizeOptions = [...defaultPageSizeOptions],
}: {
  table: ReactTable<typeof dashboardFeatures, TData>;
  pageSizeOptions?: number[];
}) {
  const { t } = useTranslation("common");
  const pageIndex = table.state.pagination.pageIndex;
  const pageCount = table.getPageCount() || 1;
  const currentPage = pageIndex + 1;

  return (
    <div className="flex flex-col gap-3 border-t border-border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Text as="div" className="text-muted-foreground">
          {t("table.pageOf", { current: currentPage, count: pageCount })}
        </Text>
        <select
          value={table.state.pagination.pageSize}
          onChange={(event) => table.setPageSize(Number(event.target.value))}
          className="h-7 rounded-[var(--radius-input)] border border-border bg-surface px-1.5 text-xs text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
          aria-label={t("table.rowsPerPage")}
        >
          {pageSizeOptions.map((pageSize) => (
            <option key={pageSize} value={pageSize}>
              {t("table.rowsOption", { count: pageSize })}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center justify-end gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="sm:size-7"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
          aria-label={t("table.previousPage")}
        >
          <CaretLeft className="size-4" />
        </Button>
        <div className="hidden items-center gap-0.5 sm:flex">
          {pageItems(currentPage, pageCount).map((item, index) =>
            item === "…" ? (
              <span key={`gap-${index}`} className="px-1 text-sm text-muted-foreground">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => table.setPageIndex(item - 1)}
                aria-label={`Page ${item}`}
                aria-current={item === currentPage ? "page" : undefined}
                className={cn(
                  "grid size-7 place-items-center rounded-[var(--radius-button)] text-sm text-muted-foreground outline-none transition-colors hover:bg-interactive-hover hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50",
                  item === currentPage && "bg-interactive-hover-strong font-semibold text-primary",
                )}
              >
                {item}
              </button>
            ),
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="sm:size-7"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
          aria-label={t("table.nextPage")}
        >
          <CaretRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
