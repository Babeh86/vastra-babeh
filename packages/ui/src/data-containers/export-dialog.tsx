import { useState } from "react";
import { DownloadSimple } from "@phosphor-icons/react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../dialog";
import { Checkbox } from "../checkbox";
import { Button } from "../button";
import { Text } from "../typography";

/**
 * A table, as a spreadsheet (`C-ExportDialog`).
 *
 * Three decisions the dialog exists to make explicit, because getting any of
 * them wrong silently is worse than not exporting at all:
 *
 * - **What rows.** The page, the filtered set, or everything — and it says how
 *   many each is. "Export" that quietly means "the 25 rows on screen" is how
 *   somebody sends a customer a quarter of a report.
 * - **What columns.** The visible ones by default, because the reader arranged
 *   them; all of them on request.
 * - **Raw or formatted.** A spreadsheet wants numbers it can sum, not "Rp
 *   1.234.567" as text — that is the single most common way an export arrives
 *   useless.
 *
 * The library is dynamically imported: a page that never exports should not
 * carry a spreadsheet writer.
 *
 * There is no built-in async job tracker here. Progress is reported through the optional `onJobStart` /
 * `onJobUpdate` callbacks instead of an app-level job store, so a host app can
 * wire this into whatever notification UI it already has (or ignore it).
 */

export type ExportScope = "page" | "filtered" | "all";

export type ExportJobUpdate =
  { state: "done"; progress: number } | { state: "failed"; error: string };

let exportCount = 0;
const nextExportId = () => (exportCount += 1);

export function ExportDialog<Row extends Record<string, unknown>>({
  open,
  onOpenChange,
  fileName,
  columns,
  counts,
  getRows,
  onJobStart,
  onJobUpdate,
  labels,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileName: string;
  /** Every column, with whether the reader currently has it visible. */
  columns: { id: string; header: string; visible: boolean; value: (row: Row) => unknown }[];
  counts: Record<ExportScope, number>;
  getRows: (scope: ExportScope) => Row[] | Promise<Row[]>;
  /** Called once the export starts, so a caller can show its own progress UI. */
  onJobStart?: (job: { id: string; label: string }) => void;
  onJobUpdate?: (id: string, update: ExportJobUpdate) => void;
  labels?: Partial<Record<ExportLabel, string>>;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [scope, setScope] = useState<ExportScope>("filtered");
  const [allColumns, setAllColumns] = useState(false);
  const [raw, setRaw] = useState(true);

  const chosen = columns.filter((column) => allColumns || column.visible);

  async function run() {
    // A counter rather than a clock: monotonic and collision-free without
    // reaching for a global id generator.
    const id = `export-${nextExportId()}`;
    onOpenChange(false);
    onJobStart?.({ id, label: text.jobLabel.replace("{count}", String(counts[scope])) });
    try {
      // Dynamic: the writer is a real dependency, but a page that never
      // exports should not carry it in its main bundle.
      const [{ default: writeXlsxFile }, rows] = await Promise.all([
        import("write-excel-file"),
        Promise.resolve(getRows(scope)),
      ]);

      const header = chosen.map((column) => ({
        value: column.header,
        fontWeight: "bold" as const,
      }));
      const body = rows.map((row) =>
        chosen.map((column) => {
          const value = column.value(row);
          // Raw means a number the spreadsheet can sum. Formatted text is how
          // an export arrives useless.
          return raw && typeof value === "number"
            ? { value, type: Number }
            : { value: value == null ? "" : String(value), type: String };
        }),
      );

      // The library's overloads describe three different call shapes and the
      // rows-of-cells one does not carry `columns` in its types even though it
      // accepts it. Asserting the options rather than the data keeps the cells
      // type-checked, which is the half that actually goes wrong.
      await writeXlsxFile(
        [header, ...body] as never,
        {
          fileName,
          columns: chosen.map(() => ({ width: 22 })),
        } as never,
      );
      onJobUpdate?.(id, { state: "done", progress: 100 });
    } catch {
      onJobUpdate?.(id, { state: "failed", error: text.failed });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{text.title}</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{text.rows}</legend>
            <div className="space-y-1.5">
              {(["page", "filtered", "all"] as ExportScope[]).map((option) => (
                <label key={option} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === option}
                    onChange={() => setScope(option)}
                  />
                  {text[option]} — {counts[option]}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={allColumns} onCheckedChange={(v) => setAllColumns(v === true)} />
            {text.allColumns.replace("{count}", String(columns.length))}
          </label>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={raw} onCheckedChange={(v) => setRaw(v === true)} />
            {text.raw}
          </label>
          <Text className="text-xs text-muted-foreground">{text.rawHint}</Text>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {text.cancel}
          </Button>
          <Button size="sm" onClick={run}>
            <DownloadSimple />
            {text.confirm.replace("{count}", String(counts[scope]))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type ExportLabel =
  | "all"
  | "allColumns"
  | "cancel"
  | "confirm"
  | "failed"
  | "filtered"
  | "jobLabel"
  | "page"
  | "raw"
  | "rawHint"
  | "rows"
  | "sheet"
  | "title";

const DEFAULT_LABELS: Record<ExportLabel, string> = {
  all: "Everything",
  allColumns: "Include all {count} columns, not just the ones I can see",
  cancel: "Cancel",
  confirm: "Export {count} rows",
  failed: "The export could not be written. Nothing was downloaded.",
  filtered: "The filtered set",
  jobLabel: "Exporting {count} rows",
  page: "This page",
  raw: "Raw numbers",
  rawHint:
    "A spreadsheet wants numbers it can sum. Turn this off only when the file is for reading, not for working in.",
  rows: "Which rows",
  sheet: "Export",
  title: "Export to spreadsheet",
};
