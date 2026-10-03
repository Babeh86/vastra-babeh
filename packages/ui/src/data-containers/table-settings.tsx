import { useState } from "react";
import type { RowData } from "@tanstack/table-core";
import type { ColumnVisibilityState } from "@tanstack/table-core";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { Button } from "../button";
import { Select } from "../select";
import { Switch } from "../switch";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../dialog";
import { dataTableColumnId, resolveColumnVisibility, type DataTableColumn } from "./data-table";
import { cn } from "@ozwals/utils";

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </h3>
        {aside ? <span className="text-xs numeric text-muted-foreground">{aside}</span> : null}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/**
 * Kosakata densitas tabel, satu untuk seluruh monorepo.
 *
 * Sebelumnya paket ini memakai `comfortable|spacious` sementara preferensi
 * pengguna dan token CSS memakai `default|relaxed` — dua kosakata untuk konsep
 * yang sama, jadi setelan yang disimpan tidak pernah cocok dengan yang dibaca
 * komponen. Yang menang adalah kosakata yang menggerakkan token CSS
 * (`--table-cell-py`, `--table-header-h`), karena itulah yang benar-benar
 * mengubah tampilan.
 */
export type TableDensity = "compact" | "default" | "relaxed";

const densityPresets: { id: TableDensity; label: string }[] = [
  { id: "compact", label: "Compact" },
  { id: "default", label: "Default" },
  { id: "relaxed", label: "Relaxed" },
];

/**
 * Everything that configures a table's presentation, behind one button.
 *
 * Saved-view management is intentionally out of scope — this component only owns column visibility and
 * display preferences, driven entirely by props. A host app wanting saved
 * views composes them around this component instead of inside it.
 */
export function TableSettings<T extends RowData>({
  columns,
  columnVisibility,
  onColumnVisibilityChange,
  density,
  onDensityChange,
  pageSize,
  pageSizeOptions = [10, 25, 50, 100],
  onPageSizeChange,
  stickyHeader,
  onStickyHeaderChange,
}: {
  columns: DataTableColumn<T>[];
  columnVisibility: ColumnVisibilityState;
  onColumnVisibilityChange: (visibility: ColumnVisibilityState) => void;
  density?: TableDensity;
  onDensityChange?: (density: TableDensity) => void;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (pageSize: number) => void;
  stickyHeader?: boolean;
  onStickyHeaderChange?: (stickyHeader: boolean) => void;
}) {
  const [open, setOpen] = useState(false);

  const entries = columns
    .map((column) => ({
      id: dataTableColumnId(column),
      header: column.header,
      defaultVisible: !column.meta?.defaultHidden,
    }))
    .filter(
      (entry): entry is { id: string; header: string; defaultVisible: boolean } =>
        entry.id !== null && typeof entry.header === "string",
    );
  // What is on screen: `meta.defaultHidden` under the explicit choices.
  const effective = resolveColumnVisibility(columns, columnVisibility);
  const hiddenCount = entries.filter((entry) => effective[entry.id] === false).length;

  // Only departures from a column's default are kept, so a URL or a saved view
  // carries what someone changed and nothing else.
  const toggleColumn = (entry: { id: string; defaultVisible: boolean }, visible: boolean) => {
    const next = { ...columnVisibility };
    if (visible === entry.defaultVisible) delete next[entry.id];
    else next[entry.id] = visible;
    onColumnVisibilityChange(next);
  };
  const showAll = () =>
    onColumnVisibilityChange(
      Object.fromEntries(
        entries.filter((entry) => !entry.defaultVisible).map((entry) => [entry.id, true]),
      ),
    );

  const showDisplaySection =
    density !== undefined || pageSize !== undefined || stickyHeader !== undefined;

  return (
    <>
      <Button
        variant="outline"
        // `h-9` matches Input and Select — the button default is 40px, which
        // left this sitting a row taller than the search field beside it.
        // Grows a label only when something is applied; otherwise it is an
        // icon.
        className={cn("h-9 shrink-0", hiddenCount > 0 ? "px-3" : "px-2.5")}
        onClick={() => setOpen(true)}
        aria-label="Table settings"
        title="Table settings"
      >
        <SlidersHorizontal />
        {hiddenCount > 0 ? <span>{hiddenCount} hidden</span> : null}
      </Button>

      {/*
       * Uses the plain `Dialog` primitive directly, rather than
       * platform-ui's `DetailModal`, because `packages/ui` cannot depend on
       * `packages/platform-ui` (the dependency is one-way: platform-ui
       * builds on ui, never the reverse). This settings dialog is a minimal
       * stand-in for that reason.
       */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Table settings</DialogTitle>
            <DialogDescription>
              Choose which columns show and how the table displays.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="space-y-6">
              <Section
                title="Columns"
                aside={`${entries.length - hiddenCount} of ${entries.length} shown`}
              >
                <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                  {entries.map((entry) => {
                    const visible = effective[entry.id] !== false;
                    return (
                      <label
                        key={entry.id}
                        className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-1 py-1 text-sm transition-colors hover:bg-interactive-hover"
                      >
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={() => toggleColumn(entry, !visible)}
                          className="size-4 shrink-0 rounded border-border accent-primary"
                        />
                        <span className="truncate-safe">{entry.header}</span>
                      </label>
                    );
                  })}
                </div>
                {hiddenCount > 0 ? (
                  <Button variant="ghost" size="sm" className="mt-2" onClick={showAll}>
                    Show all columns
                  </Button>
                ) : null}
              </Section>

              {showDisplaySection ? (
                <Section title="Display">
                  <div className="space-y-3">
                    {density !== undefined && onDensityChange ? (
                      <label className="flex items-center justify-between gap-4">
                        <span className="text-sm">Row density</span>
                        <Select
                          className="w-40"
                          value={density}
                          onChange={(event) => onDensityChange(event.target.value as TableDensity)}
                        >
                          {densityPresets.map((preset) => (
                            <option key={preset.id} value={preset.id}>
                              {preset.label}
                            </option>
                          ))}
                        </Select>
                      </label>
                    ) : null}
                    {pageSize !== undefined && onPageSizeChange ? (
                      <label className="flex items-center justify-between gap-4">
                        <span className="text-sm">Default page size</span>
                        <Select
                          className="w-40"
                          value={pageSize}
                          onChange={(event) => onPageSizeChange(Number(event.target.value))}
                        >
                          {pageSizeOptions.map((size) => (
                            <option key={size} value={size}>
                              {size} rows
                            </option>
                          ))}
                        </Select>
                      </label>
                    ) : null}
                    {stickyHeader !== undefined && onStickyHeaderChange ? (
                      <div className="flex items-center justify-between gap-4">
                        <span id="table-settings-sticky-header" className="text-sm">
                          Sticky header
                        </span>
                        <Switch
                          checked={stickyHeader}
                          onCheckedChange={onStickyHeaderChange}
                          aria-labelledby="table-settings-sticky-header"
                        />
                      </div>
                    ) : null}
                  </div>
                </Section>
              ) : null}
            </div>
          </DialogBody>
          <DialogFooter>
            <Button size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
