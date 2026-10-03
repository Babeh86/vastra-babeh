import { useState } from "react";

export type SortDir = "asc" | "desc";

export function useTableSort<TKey extends string>(defaultKey: TKey, defaultDir: SortDir = "asc") {
  const [sortKey, setSortKey] = useState<TKey>(defaultKey);
  const [sortDir, setSortDir] = useState<SortDir>(defaultDir);

  function toggleSort(key: TKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortRows<TRow extends Record<string, unknown>>(
    rows: TRow[],
    getValue?: (key: TKey, row: TRow) => string | number,
  ): TRow[] {
    return [...rows].sort((a, b) => {
      const aVal = getValue ? getValue(sortKey, a) : ((a[sortKey] as string | number) ?? "");
      const bVal = getValue ? getValue(sortKey, b) : ((b[sortKey] as string | number) ?? "");
      let cmp: number;
      if (typeof aVal === "number" && typeof bVal === "number") {
        cmp = aVal - bVal;
      } else {
        cmp = String(aVal).localeCompare(String(bVal));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }

  return { sortKey, sortDir, toggleSort, sortRows };
}
