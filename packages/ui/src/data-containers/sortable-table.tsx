import { type ReactNode, useMemo } from "react";
import { ArrowDown, ArrowUp, ArrowsDownUp } from "@phosphor-icons/react";
import { TableHead } from "../table";
import { cn } from "@ozwals/utils";
import type { SortDir } from "./use-table-sort";

export { useTableSort } from "./use-table-sort";
export type { SortDir } from "./use-table-sort";

export type SortableColumn<TKey extends string> = {
  key: TKey;
  label: string;
  className?: string;
  sortable?: boolean;
  // Provide a value extractor for sorting; defaults to row[key]
  getValue?: (row: Record<string, unknown>) => string | number;
};

export function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
  if (!active) return <ArrowsDownUp className="size-3.5 text-muted-foreground/50" />;
  return dir === "asc" ? (
    <ArrowUp className="size-3.5 text-primary" />
  ) : (
    <ArrowDown className="size-3.5 text-primary" />
  );
}

export function SortableHead<TKey extends string>({
  column,
  sortKey,
  sortDir,
  onSort,
  children,
}: {
  column: TKey;
  sortKey: TKey;
  sortDir: SortDir;
  onSort: (key: TKey) => void;
  children: ReactNode;
}) {
  const isActive = sortKey === column;
  return (
    <TableHead className="normal-case tracking-normal">
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-sm outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/20",
          isActive && "text-foreground",
        )}
      >
        {children}
        <SortIcon active={isActive} dir={sortDir} />
      </button>
    </TableHead>
  );
}

// Helper: sort an array of plain objects by a string key
export function sortByKey<TRow extends Record<string, unknown>>(
  rows: TRow[],
  key: string,
  dir: SortDir,
  numericKeys: string[] = [],
): TRow[] {
  return [...rows].sort((a, b) => {
    const aVal = a[key] ?? "";
    const bVal = b[key] ?? "";
    let cmp: number;
    if (numericKeys.includes(key)) {
      cmp = Number(aVal) - Number(bVal);
    } else {
      cmp = String(aVal).localeCompare(String(bVal));
    }
    return dir === "asc" ? cmp : -cmp;
  });
}

// Re-export useMemo so pages don't need a separate import
export { useMemo };
