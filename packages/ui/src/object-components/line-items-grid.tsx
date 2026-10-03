import { Fragment, useRef, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  CopySimple,
  MagnifyingGlass,
  Plus,
  Trash,
} from "@phosphor-icons/react";
import { Money } from "../cells/money";
import { Percent } from "../cells/percent";
import { Qty } from "../cells/qty";
import { Code } from "../cells/code";
import { DateValue } from "../cells/date-value";
import { Button } from "../button";
import { cn } from "@ozwals/utils";
import type { Decimal } from "@ozwals/types";

/**
 * The lines of a document (`C-LineItemsGrid`), read or edit.
 *
 * Columns arrive as **kinds**, not as render functions: `qty`, `money`,
 * `percent`, `code`, `text`. The kind decides alignment, precision and what
 * zero looks like — which is exactly the set of decisions the cells own, so
 * declaring the kind is how a product gets them without choosing them.
 *
 * A footer aggregate is per column and opt-in. It states **what** it totals
 * when that is not every row, because a sum of the loaded page is a different
 * number from a sum of the document (`L-09.5`).
 *
 * ## Edit mode
 *
 * One component, not two. A separate editable grid would be a second
 * implementation of the same table, and second implementations drift — the read
 * grid gains a column kind, the edit grid does not, and for a while nobody
 * notices that the same document reads differently depending on whether you can
 * change it.
 *
 * A column becomes editable by carrying an `edit` descriptor; a column without
 * one stays read-only even in edit mode, which is how a computed amount stays
 * computed. The grid never owns the rows — it calls `onRowsChange` with the
 * next array and the page decides what that means.
 *
 * Totals in edit mode are the client's arithmetic, not the server's, so they
 * are marked as a preview until the server answers (`L-13.2`).
 */

export type LineColumnKind = "code" | "text" | "date" | "qty" | "money" | "percent" | "custom";

/** The tone of a column's note line. Colour is never alone — the note says it in words. */
export type LineNoteTone = "muted" | "danger" | "warning" | "success";

/** How a column's cell is edited. A column without one is read-only. */
export type LineColumnEdit<Row> = {
  /** The row with this cell's new raw text applied. Pure — no mutation. */
  set: (row: Row, raw: string) => Row;
  /** What is wrong with this cell, if anything (`L-05`). */
  error?: (row: Row) => string | undefined;
  placeholder?: string;
  inputMode?: "text" | "numeric" | "decimal";
  /**
   * A picker for this cell (`C-ValueHelp`). The field stays typable — someone
   * who knows the code should never have to open a dialog to enter it — and
   * the trigger is there for everyone else.
   */
  pick?: { label: string; onOpen: (row: Row) => void };
  /**
   * Whether this row's cell can be edited. A column whose meaning depends on
   * the row — a batch number only for a part tracked by batch, an expiry only
   * for one that expires — is editable where it applies and reads as a value
   * (or its `empty` label) everywhere else. Default: every row.
   */
  enabled?: (row: Row) => boolean;
};

export type LineColumn<Row> = {
  id: string;
  header: string;
  kind: LineColumnKind;
  /** The value for a row. Its type follows the kind. */
  value: (row: Row) => Decimal | string | number | null | undefined;
  /**
   * For `qty` — the unit decides the precision (`F-13`). In edit mode it sits
   * inside the cell after the figure, so "12" is never read without "pcs".
   */
  uom?: (row: Row) => string | undefined;
  /**
   * For `money` and `qty`: a word for zero instead of the dash — "No
   * charge" for a line given away, "None" for nothing left.
   */
  zeroLabel?: string;
  /**
   * A word for a missing value instead of the dash — "Not priced", "Not
   * needed" for a batch on a part not tracked by batch.
   */
  empty?: string;
  /** For `custom` — anything the kinds do not cover. */
  render?: (row: Row) => ReactNode;
  /** A total under the column. */
  total?: Decimal | number | string;
  /** Narrower than the rest — a line number, a percentage. */
  narrow?: boolean;
  edit?: LineColumnEdit<Row>;
  /**
   * One quiet line under the value — "3 short", "below reorder point" —
   * aligned with the value. Shown under an editable cell too; a cell's
   * error still goes under the row, where it has room to be read.
   */
  note?: (row: Row) => ReactNode;
  /**
   * The note's tone for this row. Defaults to the value's `emphasis` when
   * that is `danger` or `warning` — a figure marked wrong has a note saying
   * why in the same voice — and to muted otherwise.
   */
  noteTone?: (row: Row) => LineNoteTone | undefined;
  /**
   * The value's weight for this row: `strong` for the figure that is the
   * news on this line, `muted` for one that is only context, `danger` /
   * `warning` for one that is wrong — always alongside words in `note` or a
   * row message (PRINSIP §4).
   */
  emphasis?: (row: Row) => "strong" | "muted" | "danger" | "warning" | undefined;
  className?: string;
};

/** A message under a row, in either mode (`L-05`). */
export type LineRowMessage = { tone: "error" | "warning"; message: string };

const NOTE_TONE_CLASS: Record<LineNoteTone, string> = {
  muted: "text-muted-foreground",
  danger: "text-danger-on-tint",
  warning: "text-warning-on-tint",
  success: "text-success-on-tint",
};

const EMPHASIS_CLASS = {
  strong: "font-semibold",
  muted: "text-muted-foreground",
  danger: "font-medium text-danger-on-tint",
  warning: "font-medium text-warning-on-tint",
} as const;

/**
 * The DOM id of one editable cell.
 *
 * Exported because `C-MessageSummary` deep-links to it: an issue that says
 * "line 147 has no price" is unusable on a 200-line document unless clicking it
 * lands the cursor in that cell. The page builds the same id for the summary's
 * `target`, so the two cannot disagree about where a problem is.
 */
export function lineCellId(gridId: string, rowKey: string, columnId: string) {
  return `${gridId}-${rowKey}-${columnId}`;
}

export function LineItemsGrid<Row>({
  rows,
  columns,
  rowKey,
  /** Names what the footer totals when it is not every row (`L-09.5`). */
  totalLabel,
  emptyLabel,
  /** Marks a row that has something wrong with it (`L-05`). */
  rowState,
  mode = "read",
  /** Required in edit mode: the grid proposes, the page disposes. */
  onRowsChange,
  /** Enables `Add line` and the row growth that `Enter` and paste depend on. */
  newRow,
  /**
   * Enables `Duplicate line`. It is the page's job, not the grid's: a copy has
   * to keep the original's values and shed its key, and only the page knows how
   * its keys are made. Guessing produced two rows with one DOM id, which React
   * then reconciles as one row.
   */
  duplicateRow,
  /** Namespaces the cell ids this grid hands to `C-MessageSummary`. */
  gridId = "line",
  /** Marks the footer figures as the client's arithmetic (`L-13.2`). */
  totalsArePreview = false,
  /**
   * `false` drops move / duplicate / remove in edit mode — for lines bound to
   * a source document (a delivery's lines come from the order, a receipt's
   * from the PO), where only a quantity may change and a row cannot be
   * reordered, copied or deleted.
   */
  rowActions = true,
  /**
   * Messages under a row, in read mode as well as edit — a line that cannot
   * ship, a price below cost. Column `edit.error`s are shown too, in both
   * modes.
   */
  rowMessages,
  labels,
  className,
}: {
  rows: Row[];
  columns: LineColumn<Row>[];
  rowKey: (row: Row) => string;
  totalLabel?: string;
  emptyLabel: string;
  rowState?: (row: Row) => "invalid" | "warning" | undefined;
  mode?: "read" | "edit";
  onRowsChange?: (rows: Row[]) => void;
  newRow?: () => Row;
  duplicateRow?: (row: Row) => Row;
  gridId?: string;
  totalsArePreview?: boolean;
  rowActions?: boolean;
  rowMessages?: (row: Row) => LineRowMessage[] | undefined;
  labels?: Partial<Record<EditLabel, string>>;
  className?: string;
}) {
  const editing = mode === "edit" && Boolean(onRowsChange);
  const actionsColumn = editing && rowActions;
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const text = { ...DEFAULT_LABELS, ...labels };
  const scrollLabel = totalLabel ?? emptyLabel;

  if (rows.length === 0 && !editing) {
    return <p className="px-5 py-6 text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  const hasTotals = columns.some((column) => column.total !== undefined);
  const editableIds = columns.filter((column) => column.edit).map((column) => column.id);

  function replace(index: number, row: Row) {
    onRowsChange?.(rows.map((existing, at) => (at === index ? row : existing)));
  }

  function move(index: number, by: number) {
    const to = index + by;
    if (to < 0 || to >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(index, 1);
    next.splice(to, 0, moved);
    onRowsChange?.(next);
  }

  /**
   * Move the caret the way a spreadsheet does.
   *
   * `Tab` is left alone — the browser already walks the cells in DOM order, and
   * re-implementing it would only be a worse version. `Enter` goes down a row
   * in the same column, which is what someone entering a price per line is
   * actually doing, and on the last row it grows the document rather than
   * stopping dead.
   */
  function focusCell(rowIndex: number, columnId: string) {
    const target = rows[rowIndex];
    if (!target) return;
    const id = lineCellId(gridId, rowKey(target), columnId);
    const input = bodyRef.current?.ownerDocument.getElementById(id);
    if (input instanceof HTMLInputElement) {
      input.focus();
      input.select();
    }
  }

  function onCellKeyDown(
    event: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    columnId: string,
  ) {
    if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    }
    const down = event.key === "Enter" || event.key === "ArrowDown";
    const up = event.key === "ArrowUp";
    if (!down && !up) return;
    event.preventDefault();

    if (up) {
      focusCell(rowIndex - 1, columnId);
      return;
    }
    if (rowIndex + 1 < rows.length) {
      focusCell(rowIndex + 1, columnId);
      return;
    }
    // Past the last row: `Enter` adds one, an arrow does not. Growing a
    // document by leaning on a cursor key is not a thing anyone means to do.
    if (event.key === "Enter" && newRow) {
      onRowsChange?.([...rows, newRow()]);
      // The new row has not rendered yet, so the focus waits a frame.
      requestAnimationFrame(() => focusCell(rows.length, columnId));
    }
  }

  /**
   * Paste a block from a spreadsheet.
   *
   * Anyone maintaining a two-hundred line document keeps it in a spreadsheet
   * and pastes it in. Losing all but the first cell of that paste is the single
   * most expensive thing a line grid can do, so a paste carrying tabs or
   * newlines fills a range from the cell it landed in — down and to the right,
   * along the editable columns, growing the document if it runs out of rows.
   */
  function onCellPaste(
    event: React.ClipboardEvent<HTMLInputElement>,
    rowIndex: number,
    columnId: string,
  ) {
    const clipboard = event.clipboardData.getData("text/plain");
    if (!clipboard.includes("\t") && !clipboard.includes("\n")) return;

    event.preventDefault();
    const matrix = clipboard
      .replace(/\r\n?/g, "\n")
      .replace(/\n$/, "")
      .split("\n")
      .map((line) => line.split("\t"));

    const startColumn = editableIds.indexOf(columnId);
    if (startColumn < 0) return;

    const next = [...rows];
    matrix.forEach((cells, offset) => {
      const at = rowIndex + offset;
      if (at >= next.length) {
        if (!newRow) return;
        next.push(newRow());
      }
      cells.forEach((raw, cellOffset) => {
        const column = columns.find((entry) => entry.id === editableIds[startColumn + cellOffset]);
        if (!column?.edit) return;
        next[at] = column.edit.set(next[at], raw.trim());
      });
    });
    onRowsChange?.(next);
  }

  return (
    <div className={cn(className)} data-component="line-items" data-mode={mode}>
      {/* Focusable: a region that scrolls but cannot be reached by keyboard is
            content a keyboard user cannot see. `tabIndex={0}` is the whole fix,
            and axe is right to call it serious. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- exactly the pattern the comment above argues for: a scrollable `role="region"` genuinely needs to be keyboard-reachable, which is what this rule otherwise exists to prevent elsewhere. */}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={scrollLabel}>
        <table className="w-full text-sm">
          <thead className="bg-table-header">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className={cn(
                    "px-3 py-2 font-medium",
                    alignment(column.kind),
                    column.narrow && "w-20",
                  )}
                >
                  {column.header}
                </th>
              ))}
              {actionsColumn ? (
                <th scope="col" className="w-28 px-3 py-2">
                  <span className="sr-only">{text.rowActions}</span>
                </th>
              ) : null}
            </tr>
          </thead>

          <tbody ref={bodyRef}>
            {rows.map((row, index) => {
              const state = rowState?.(row);
              const key = rowKey(row);
              const errors: (LineRowMessage & { id: string })[] = [
                ...columns.flatMap((column) => {
                  const message = column.edit?.error?.(row);
                  return message
                    ? [{ id: lineCellId(gridId, key, column.id), tone: "error" as const, message }]
                    : [];
                }),
                ...(rowMessages?.(row) ?? []).map((entry, at) => ({
                  ...entry,
                  id: `${gridId}-${key}-message-${at}`,
                })),
              ];
              const rowTone = errors.some((error) => error.tone === "error") ? "error" : "warning";
              return (
                <Fragment key={key}>
                  <tr
                    id={`${gridId}-${key}`}
                    data-state={state}
                    className={cn(
                      "border-t border-border",
                      state === "invalid" && "bg-danger/6",
                      state === "warning" && "bg-warning/8",
                    )}
                  >
                    {columns.map((column) => (
                      <td key={column.id} className={cn("px-3 py-2 align-top", column.className)}>
                        {editing && column.edit && (column.edit.enabled?.(row) ?? true) ? (
                          <EditCell
                            id={lineCellId(gridId, key, column.id)}
                            column={column}
                            row={row}
                            onChange={(raw) => replace(index, column.edit!.set(row, raw))}
                            onKeyDown={(event) => onCellKeyDown(event, index, column.id)}
                            onPaste={(event) => onCellPaste(event, index, column.id)}
                          />
                        ) : (
                          <LineCell column={column} row={row} />
                        )}
                      </td>
                    ))}
                    {actionsColumn ? (
                      <td className="px-3 py-2 align-top">
                        <div className="flex items-center justify-end gap-0.5">
                          <IconAction
                            label={text.moveUp}
                            disabled={index === 0}
                            onClick={() => move(index, -1)}
                          >
                            <ArrowUp />
                          </IconAction>
                          <IconAction
                            label={text.moveDown}
                            disabled={index === rows.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            <ArrowDown />
                          </IconAction>
                          {duplicateRow ? (
                            <IconAction
                              label={text.duplicate}
                              onClick={() =>
                                onRowsChange?.([
                                  ...rows.slice(0, index + 1),
                                  duplicateRow(row),
                                  ...rows.slice(index + 1),
                                ])
                              }
                            >
                              <CopySimple />
                            </IconAction>
                          ) : null}
                          <IconAction
                            label={text.remove}
                            onClick={() => onRowsChange?.(rows.filter((_, at) => at !== index))}
                          >
                            <Trash />
                          </IconAction>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                  {/* Errors sit under the row, not under the cell. A message
                    under a narrow numeric column wraps to one word a line and
                    is unreadable; across the row it reads, and the input still
                    owns it through `aria-errormessage`. */}
                  {errors.length > 0 ? (
                    <tr
                      className={cn(
                        "border-t-0",
                        rowTone === "error" ? "bg-danger/6" : "bg-warning/8",
                      )}
                      data-row-errors={key}
                    >
                      <td colSpan={columns.length + 1} className="px-3 pb-2">
                        <ul className="space-y-0.5">
                          {errors.map((error) => (
                            <li
                              key={error.id}
                              id={`${error.id}-error`}
                              className={cn(
                                "text-xs",
                                error.tone === "error"
                                  ? "text-danger-on-tint"
                                  : "text-warning-on-tint",
                              )}
                            >
                              {error.message}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>

          {hasTotals ? (
            <tfoot>
              <tr className="border-t-2 border-border bg-surface-muted font-medium">
                {columns.map((column, index) => (
                  <td key={column.id} className={cn("px-3 py-2", alignment(column.kind))}>
                    {index === 0 && totalLabel ? (
                      <span className="font-medium">{totalLabel}</span>
                    ) : column.total !== undefined ? (
                      <span
                        // A preview is the client's arithmetic. It is written
                        // as provisional until the server answers, because a
                        // number that looks settled and then changes is worse
                        // than one that never claimed to be settled (`L-13.2`).
                        data-preview={totalsArePreview || undefined}
                        title={totalsArePreview ? text.preview : undefined}
                        className={cn(
                          totalsArePreview &&
                            "underline decoration-dotted decoration-from-font underline-offset-4",
                        )}
                      >
                        {column.kind === "money" ? (
                          <Money
                            value={column.total != null ? (String(column.total) as Decimal) : null}
                            zero="zero"
                          />
                        ) : (
                          <Qty
                            value={column.total != null ? (String(column.total) as Decimal) : null}
                          />
                        )}
                      </span>
                    ) : null}
                  </td>
                ))}
                {actionsColumn ? <td /> : null}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      {/* The bar holds "Add line" and the provisional-totals note. With
          neither — a receipt whose lines are bound to the order — it would
          be an empty band under the table, so it is not drawn. */}
      {editing && (newRow || totalsArePreview) ? (
        <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2">
          {newRow ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onRowsChange?.([...rows, newRow()]);
                requestAnimationFrame(() => focusCell(rows.length, editableIds[0]));
              }}
            >
              <Plus />
              {text.addRow}
            </Button>
          ) : (
            <span />
          )}
          {totalsArePreview ? (
            <span className="text-xs text-muted-foreground">{text.preview}</span>
          ) : null}
        </div>
      ) : null}

      {rows.length === 0 && editing ? (
        <p className="px-3 pb-3 text-sm text-muted-foreground">{emptyLabel}</p>
      ) : null}
    </div>
  );
}

type EditLabel =
  "addRow" | "duplicate" | "moveDown" | "moveUp" | "preview" | "remove" | "rowActions";

/**
 * English defaults so the grid is usable without a translation pass, overridden
 * per call site. The design module renders it in English by definition; a
 * product passes `labels` from its own namespace.
 */
const DEFAULT_LABELS: Record<EditLabel, string> = {
  addRow: "Add line",
  duplicate: "Duplicate line",
  moveDown: "Move line down",
  moveUp: "Move line up",
  preview: "Provisional until saved",
  remove: "Remove line",
  rowActions: "Line actions",
};

function alignment(kind: LineColumnKind) {
  // Alignment follows the kind, not the author's taste (`L-09.1`).
  return kind === "qty" || kind === "money" || kind === "percent" ? "text-right" : "text-left";
}

function IconAction({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="iconSm"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function EditCell<Row>({
  id,
  column,
  row,
  onChange,
  onKeyDown,
  onPaste,
}: {
  id: string;
  column: LineColumn<Row>;
  row: Row;
  onChange: (raw: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onPaste: (event: React.ClipboardEvent<HTMLInputElement>) => void;
}) {
  const edit = column.edit;
  const error = edit?.error?.(row);
  const value = column.value(row);
  const unit = column.kind === "qty" ? column.uom?.(row) : undefined;
  const note = column.note?.(row);
  const date = column.kind === "date";

  const input = (
    <input
      id={id}
      type={date ? "date" : "text"}
      aria-label={unit ? `${column.header} (${unit})` : column.header}
      aria-invalid={error ? true : undefined}
      aria-errormessage={error ? `${id}-error` : undefined}
      inputMode={
        date ? undefined : (edit?.inputMode ?? (isNumeric(column.kind) ? "decimal" : "text"))
      }
      placeholder={edit?.placeholder}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      className={cn(
        "h-[var(--hit-min)] w-full rounded-[var(--radius-input)] border bg-surface px-2 text-sm text-foreground outline-none transition-colors",
        "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20",
        // A figure being typed stays readable in a narrow column: the input
        // never collapses below five digits, the column grows instead.
        isNumeric(column.kind) ? "numeric min-w-16 text-right" : "min-w-0",
        error ? "border-danger" : "border-transparent hover:border-border",
      )}
    />
  );

  // The unit sits inside the cell, after the figure — the same place it
  // sits in the read cell — so a typed "12" is never read without "pcs".
  const field = unit ? (
    <div className="flex items-center gap-1.5">
      {input}
      <span className="shrink-0 text-xs text-muted-foreground" aria-hidden>
        {unit}
      </span>
    </div>
  ) : (
    input
  );

  const control = edit?.pick ? (
    <div className="flex items-center gap-1">
      {field}
      <Button
        type="button"
        variant="ghost"
        size="iconSm"
        aria-label={edit.pick.label}
        title={edit.pick.label}
        onClick={() => edit.pick?.onOpen(row)}
      >
        <MagnifyingGlass />
      </Button>
    </div>
  ) : (
    field
  );

  if (!note) return control;
  return (
    <div className={alignment(column.kind)}>
      {control}
      <div className={cn("mt-0.5 text-xs", NOTE_TONE_CLASS[noteToneOf(column, row)])}>{note}</div>
    </div>
  );
}

function isNumeric(kind: LineColumnKind) {
  return kind === "qty" || kind === "money" || kind === "percent";
}

/** A note speaks in its own tone, or in the value's when the value is marked wrong. */
function noteToneOf<Row>(column: LineColumn<Row>, row: Row): LineNoteTone {
  const own = column.noteTone?.(row);
  if (own) return own;
  const emphasis = column.emphasis?.(row);
  return emphasis === "danger" || emphasis === "warning" ? emphasis : "muted";
}

function LineCell<Row>({ column, row }: { column: LineColumn<Row>; row: Row }) {
  const note = column.note?.(row);
  const tone = column.emphasis?.(row);
  if (!note && !tone) return <LineValue column={column} row={row} />;
  return (
    <div className={alignment(column.kind)}>
      <div className={tone ? EMPHASIS_CLASS[tone] : undefined}>
        <LineValue column={column} row={row} />
      </div>
      {note ? (
        <div className={cn("mt-0.5 text-xs", NOTE_TONE_CLASS[noteToneOf(column, row)])}>{note}</div>
      ) : null}
    </div>
  );
}

function LineValue<Row>({ column, row }: { column: LineColumn<Row>; row: Row }) {
  if (column.kind === "custom") return <>{column.render?.(row)}</>;

  const value = column.value(row);
  const blank = value === null || value === undefined || value === "";
  const decVal = blank ? null : (String(value) as Decimal);

  switch (column.kind) {
    case "money":
      return <Money value={decVal} zeroLabel={column.zeroLabel} empty={column.empty} />;
    case "qty":
      return (
        <Qty
          value={decVal}
          uom={column.uom?.(row)}
          empty={column.empty}
          zeroLabel={column.zeroLabel}
        />
      );
    case "percent":
      return <Percent value={decVal} empty={column.empty} />;
    case "date":
      return blank ? <EmptyValue label={column.empty} /> : <DateValue value={String(value)} />;
    case "code":
      return blank ? <EmptyValue label={column.empty} /> : <Code value={String(value)} />;
    default:
      return blank ? <EmptyValue label={column.empty} /> : <span className="min-w-0">{value}</span>;
  }
}

function EmptyValue({ label }: { label?: string }) {
  return <span className="text-muted-foreground">{label ?? "—"}</span>;
}
