import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CaretRight, Check } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { TableEmptyState } from "./table-states";
import { Text } from "../typography";

/**
 * A short, complete set (`C-List`).
 *
 * `D-02`'s first row: when a set is small, has few attributes, and is mainly
 * there to be picked from, a table is five columns of nothing plus four rows of
 * chrome above six rows of data. This is the shape for that — units, payment
 * terms, part categories, roles.
 *
 * The rule that keeps it from becoming a table again: **two lines and one
 * trailing value**. The moment a third attribute has to be visible, the set has
 * outgrown this and wants `C-DataTable`.
 */

export type ListItem = {
  id: string;
  title: string;
  /**
   * One line under the title — a code and a serial, a date. A node so a code
   * keeps its monospace; still one line, not a third column in disguise.
   */
  description?: ReactNode;
  /** A status, a count, a figure — one thing, at the end. */
  trailing?: ReactNode;
  disabled?: boolean;
  /**
   * Makes the row a link. For a list of doors — queues on a home page,
   * related documents — where choosing a row means going there, and the
   * browser should treat it as a link (open in new tab, copy address).
   */
  to?: string;
  /**
   * Marks this row as chosen, independently of the others — for a list
   * where several can be on at once (units loaded on a truck). A single
   * current row uses `selectedId` on the list instead.
   *
   * Setting it (true **or** false) makes the row a toggle: with `onSelect`
   * a press switches it on and off, so the row carries a check when on and
   * no chevron — a chevron promises somewhere to go, and a toggle goes
   * nowhere.
   */
  selected?: boolean;
};

export function RecordList({
  items,
  onSelect,
  selectedId,
  emptyLabel,
  variant = "card",
  className,
}: {
  items: ListItem[];
  onSelect?: (id: string) => void;
  selectedId?: string;
  emptyLabel: string;
  /**
   * `card` (default) draws its own frame. `flush` draws none — only the
   * dividers between rows — for a list that already sits in a `Section` or a
   * `RailPanel`, where a second border is the card-in-a-card PRINSIP §3
   * forbids. Rows then take their inset from the container: none in a
   * padded container (their hover wash bleeds half a rem past the text),
   * the card's own inset inside a `Section flush` card.
   */
  variant?: "card" | "flush";
  className?: string;
}) {
  if (items.length === 0) return <TableEmptyState title={emptyLabel} />;

  const flush = variant === "flush";

  return (
    <ul
      className={cn(
        "divide-y divide-border",
        !flush && "overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface",
        className,
      )}
      data-component="record-list"
      data-variant={variant}
    >
      {items.map((item) => (
        <li key={item.id}>
          <RecordListRow
            item={item}
            flush={flush}
            current={selectedId === item.id}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ul>
  );
}

function RecordListRow({
  item,
  flush,
  current,
  onSelect,
}: {
  item: ListItem;
  flush: boolean;
  current: boolean;
  onSelect?: (id: string) => void;
}) {
  const row = cn(
    "flex w-full items-center gap-3 py-2.5 text-left",
    flush ? "px-[var(--record-list-inset,0px)]" : "px-4",
  );
  const interactive = Boolean(item.to || onSelect);
  const toggle = Boolean(onSelect) && item.selected !== undefined && !item.to;
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <Text className="truncate-safe text-sm font-medium">{item.title}</Text>
        {item.description ? (
          <Text as="div" tone="muted" lines={1}>
            {item.description}
          </Text>
        ) : null}
      </span>
      {item.trailing}
      {toggle ? (
        <Check
          className={cn("size-4 shrink-0 text-primary", !item.selected && "invisible")}
          weight="bold"
          aria-hidden
        />
      ) : interactive ? (
        <CaretRight className="size-4 shrink-0 text-muted-foreground" />
      ) : null}
    </>
  );
  const interactiveRow = cn(
    row,
    "transition-colors hover:bg-interactive-hover",
    // A flush row has no frame of its own, so its hover wash would stop at
    // the text. It bleeds past it by `--record-list-bleed` (half a rem in a
    // padded container, nothing where the container's edge is the row's).
    flush &&
      "-mx-[var(--record-list-bleed,0.5rem)] w-[calc(100%+2*var(--record-list-bleed,0.5rem))] rounded-[var(--record-list-radius,var(--radius-sm))] px-[calc(var(--record-list-inset,0px)+var(--record-list-bleed,0.5rem))]",
    (current || item.selected === true) && "bg-primary/8 hover:bg-primary/12",
  );

  if (item.to && !item.disabled) {
    return (
      <Link to={item.to} aria-current={current ? "page" : undefined} className={interactiveRow}>
        {body}
      </Link>
    );
  }
  if (onSelect) {
    return (
      <button
        type="button"
        disabled={item.disabled}
        aria-current={current ? "true" : undefined}
        aria-pressed={item.selected}
        onClick={() => onSelect(item.id)}
        className={cn(interactiveRow, "disabled:cursor-not-allowed disabled:opacity-50")}
      >
        {body}
      </button>
    );
  }
  return <div className={row}>{body}</div>;
}
