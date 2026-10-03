import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MagnifyingGlass, Plus } from "@phosphor-icons/react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Button,
  Text,
} from "@ozwals/ui";
import { cn } from "@ozwals/utils";

/**
 * Pick a record from a list of them.
 *
 * The field that needs this is the one where a code is the truth and a name is
 * how people think: a part number, a customer, a cost centre, a tax code. A
 * plain select is wrong at that size, and a free-text field is wrong at any
 * size, because a code typed from memory is a code that is sometimes wrong.
 *
 * Three things earn their place over a select:
 *
 * - **Context columns.** Choosing a part means knowing its stock and its unit,
 *   and a picker that shows only the name makes the reader leave to find out.
 * - **Recents.** The same twenty records are picked over and over. Making
 *   someone search for what they chose an hour ago is a tax on every entry.
 * - **Inline create.** The record that is missing is discovered here, at the
 *   moment it is needed; sending someone to master data loses the document
 *   they were in the middle of.
 *
 * It is keyboard-complete by construction: the search field takes focus on
 * open, `↑`/`↓` walk the rows, `Enter` takes the active one, `Esc` closes.
 * Nothing here needs a pointer.
 */

export type ValueHelpColumn<Row> = {
  id: string;
  header: string;
  value: (row: Row) => ReactNode;
  /** Right-aligned, for a quantity or an amount. */
  numeric?: boolean;
  /** Drops out first when the dialog is narrow. */
  secondary?: boolean;
};

export type ValueHelpFilter = {
  id: string;
  label: string;
  /** Shown next to the label — how many rows this would leave. */
  count?: number;
};

export function ValueHelp<Row>({ open, onOpenChange, ...props }: ValueHelpProps<Row>) {
  /*
   * Every opening is a new session, and the session is the panel's `key`.
   *
   * Reopening is a fresh question: carrying the last search over means the
   * dialog opens showing three rows out of four hundred for reasons the reader
   * cannot see. Remounting is how that reset happens — not an effect, which
   * would run after the panel had already painted the stale search, and not
   * "Radix unmounts it anyway", which is only true once the close transition
   * has finished and is therefore not true at all in a test environment where
   * transitions never end.
   *
   * Adjusting state during render is the documented pattern for exactly this;
   * React re-renders this component before touching the DOM.
   */
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((current) => current + 1);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ValueHelpPanel key={session} {...props} onOpenChange={onOpenChange} />
    </Dialog>
  );
}

export type ValueHelpProps<Row> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  rows: Row[];
  columns: ValueHelpColumn<Row>[];
  rowKey: (row: Row) => string;
  searchText: (row: Row) => string;
  filters?: ValueHelpFilter[];
  activeFilter?: string;
  onFilterChange?: (id: string) => void;
  recentKeys?: string[];
  multiple?: boolean;
  selectedKeys?: string[];
  onSelect: (rows: Row[]) => void;
  onCreate?: (query: string) => void;
  labels?: Partial<Record<ValueHelpLabel, string>>;
};

function ValueHelpPanel<Row>({
  onOpenChange,
  title,
  rows,
  columns,
  rowKey,
  /** The text a row is searched by. Everything the reader might type. */
  searchText,
  filters,
  activeFilter,
  onFilterChange,
  /** Keys of the last-picked rows, most recent first. The page owns the list. */
  recentKeys,
  multiple = false,
  selectedKeys = [],
  onSelect,
  onCreate,
  labels,
}: Omit<ValueHelpProps<Row>, "open">) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [checked, setChecked] = useState<string[]>(selectedKeys);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Focus lands in the search field the moment a fresh panel session mounts,
  // rather than via the `autoFocus` prop — imperative focus here is
  // deliberate, not a stand-in for it, and keeps eslint-plugin-jsx-a11y happy
  // about focus being managed rather than declared.
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matching = needle
      ? rows.filter((row) => searchText(row).toLowerCase().includes(needle))
      : rows;
    if (needle || !recentKeys?.length) return matching;

    // With no search, the recents float to the top in their own order. They are
    // not a separate list: a second list would make "is it up there or down
    // here" a question the reader has to answer before every pick.
    const rank = new Map(recentKeys.map((key, index) => [key, index]));
    return [...matching].sort((a, b) => {
      const left = rank.get(rowKey(a)) ?? Number.MAX_SAFE_INTEGER;
      const right = rank.get(rowKey(b)) ?? Number.MAX_SAFE_INTEGER;
      return left - right;
    });
  }, [query, rows, searchText, recentKeys, rowKey]);

  const activeRow = visible[Math.min(active, visible.length - 1)];

  function commit(rowsToTake: Row[]) {
    onSelect(rowsToTake);
    onOpenChange(false);
  }

  function toggle(row: Row) {
    const key = rowKey(row);
    setChecked((current) =>
      current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key],
    );
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => {
        const next = current + (event.key === "ArrowDown" ? 1 : -1);
        const clamped = Math.max(0, Math.min(next, visible.length - 1));
        listRef.current
          ?.querySelector(`[data-index="${clamped}"]`)
          ?.scrollIntoView({ block: "nearest" });
        return clamped;
      });
      return;
    }
    if (event.key !== "Enter" || !activeRow) return;
    event.preventDefault();
    // In multi-select, `Enter` ticks the row and leaves the dialog open — the
    // whole point is picking several — and the footer commits.
    if (multiple) toggle(activeRow);
    else commit([activeRow]);
  }

  return (
    <DialogContent className="max-w-3xl" onKeyDown={onKeyDown} aria-describedby={undefined}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>

      <DialogBody className="space-y-3">
        <div className="relative">
          <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder={text.search}
            aria-label={text.search}
            className="h-[var(--control-h)] w-full rounded-[var(--radius-input)] border border-border bg-surface pl-9 pr-3 text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
          />
        </div>

        {filters && filters.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {filters.map((filter) => (
              <Button
                key={filter.id}
                type="button"
                size="sm"
                variant={activeFilter === filter.id ? "secondary" : "ghost"}
                aria-pressed={activeFilter === filter.id}
                onClick={() => onFilterChange?.(filter.id)}
              >
                {filter.label}
                {filter.count !== undefined ? (
                  <span className="ml-1.5 text-xs text-muted-foreground">{filter.count}</span>
                ) : null}
              </Button>
            ))}
          </div>
        ) : null}

        <div
          ref={listRef}
          className="max-h-80 overflow-y-auto rounded-[var(--radius-card)] border border-border"
        >
          {visible.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Text className="text-sm text-muted-foreground">{text.empty}</Text>
              {onCreate ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    onCreate(query.trim());
                    onOpenChange(false);
                  }}
                >
                  <Plus />
                  {text.create}
                </Button>
              ) : null}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-raised bg-table-header">
                <tr>
                  {multiple ? <th scope="col" className="w-10" /> : null}
                  {columns.map((column) => (
                    <th
                      key={column.id}
                      scope="col"
                      className={cn(
                        "px-3 py-2 text-left font-medium",
                        column.numeric && "text-right",
                        column.secondary && "hidden sm:table-cell",
                      )}
                    >
                      {column.header}
                    </th>
                  ))}
                  {!query && recentKeys?.length ? <th scope="col" className="w-20" /> : null}
                </tr>
              </thead>
              <tbody>
                {visible.map((row, index) => {
                  const key = rowKey(row);
                  const isActive = index === Math.min(active, visible.length - 1);
                  const isChecked = checked.includes(key);
                  return (
                    <tr
                      key={key}
                      data-index={index}
                      data-active={isActive || undefined}
                      aria-selected={multiple ? isChecked : isActive}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => (multiple ? toggle(row) : commit([row]))}
                      className={cn(
                        "cursor-pointer border-t border-border",
                        isActive && "bg-interactive-hover",
                        isChecked && "bg-primary/8",
                      )}
                    >
                      {multiple ? (
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            aria-label={searchText(row)}
                            onChange={() => toggle(row)}
                            onClick={(event) => event.stopPropagation()}
                          />
                        </td>
                      ) : null}
                      {columns.map((column) => (
                        <td
                          key={column.id}
                          className={cn(
                            "px-3 py-2",
                            column.numeric && "text-right",
                            column.secondary && "hidden sm:table-cell",
                          )}
                        >
                          {column.value(row)}
                        </td>
                      ))}
                      {!query && recentKeys?.length ? (
                        <td className="px-3 py-2 text-right">
                          {recentKeys.includes(key) ? (
                            <span className="text-xs text-muted-foreground">{text.recent}</span>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </DialogBody>

      <DialogFooter className="sm:justify-between">
        <div className="flex items-center gap-2">
          {onCreate && visible.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onCreate(query.trim());
                onOpenChange(false);
              }}
            >
              <Plus />
              {text.create}
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {text.cancel}
          </Button>
          {multiple ? (
            <Button
              type="button"
              size="sm"
              disabled={checked.length === 0}
              onClick={() => commit(rows.filter((row) => checked.includes(rowKey(row))))}
            >
              {text.confirm.replace("{count}", String(checked.length))}
            </Button>
          ) : null}
        </div>
      </DialogFooter>
    </DialogContent>
  );
}

type ValueHelpLabel = "cancel" | "confirm" | "create" | "empty" | "recent" | "search";

const DEFAULT_LABELS: Record<ValueHelpLabel, string> = {
  cancel: "Cancel",
  confirm: "Take {count}",
  create: "Create new",
  empty: "Nothing matches that.",
  recent: "Recent",
  search: "Search by code or name",
};
