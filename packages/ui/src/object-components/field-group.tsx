import { useId, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { EMPTY, cn } from "@ozwals/utils";

/**
 * Label–value pairs, read rather than edited (`C-FieldGroup`).
 *
 * A description list, not a grid of divs: the pairing between a label and its
 * value is the whole content, and `dl`/`dt`/`dd` is what carries it to anyone
 * not looking at the layout.
 *
 * A value that is genuinely absent renders the em dash. Blank has to keep
 * meaning "still loading" (`F-13`), and a field that silently disappears makes
 * the reader wonder whether it exists.
 *
 * A field can be a door: `to` leaves for the rows behind the figure, `onClick`
 * filters the page it sits on (a stock card's "Receipts +40" narrowing the
 * movements below), with `pressed` saying that filter is in force. The value
 * becomes the control and the label names it, so a row of buckets needs no
 * buttons drawn inside the values.
 */

export type Field = {
  id: string;
  label: string;
  value: ReactNode;
  /** Spans the full width — a note, an address. */
  wide?: boolean;
  /** Makes the value a link to the rows behind it. */
  to?: string;
  /** Makes the value a button — usually a filter on the page it sits on. */
  onClick?: () => void;
  /** With `onClick`: the filter this field applies is the one in force. */
  pressed?: boolean;
};

export function FieldGroup({
  fields,
  columns = 2,
  className,
}: {
  fields: Field[];
  /**
   * 4–6 are for a row of short figures read side by side — ageing buckets,
   * a stock card's opening/in/out/closing — not for more text fields per
   * line. They step down on narrow screens instead of squeezing.
   */
  columns?: 1 | 2 | 3 | 4 | 5 | 6;
  className?: string;
}) {
  // Static strings — Tailwind cannot see a class assembled at runtime.
  const grid = {
    1: "sm:grid-cols-1",
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-2 lg:grid-cols-4",
    5: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5",
    6: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6",
  }[columns];

  return (
    <dl
      className={cn(
        "grid grid-cols-1 gap-x-6 gap-y-4",
        grid,
        // A figure under its label reads from the label's edge. `Money` and
        // `Qty` right-align for columns (L-09); in a field there is no column.
        "[&_dd_[data-cell=money]]:text-left [&_dd_[data-cell=qty]]:text-left [&_dd_[data-cell=percent]]:text-left",
        className,
      )}
    >
      {fields.map((field) => (
        <FieldItem key={field.id} field={field} />
      ))}
    </dl>
  );
}

function FieldItem({ field }: { field: Field }) {
  const labelId = useId();
  const absent = field.value === null || field.value === undefined || field.value === "";
  const value = absent ? <span className="text-muted-foreground">{EMPTY}</span> : field.value;
  const door = cn(
    "-mx-1.5 -my-0.5 block rounded-[var(--radius-sm)] px-1.5 py-0.5 text-left outline-none transition-colors",
    "hover:bg-interactive-hover hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50",
    field.pressed && "bg-primary/8 text-primary",
  );

  return (
    <div className={cn("min-w-0", field.wide && "sm:col-span-full")}>
      <dt id={labelId} className="text-mini text-muted-foreground">
        {field.label}
      </dt>
      <dd className="mt-0.5 min-w-0 text-sm">
        {field.to && !absent ? (
          <Link to={field.to} aria-describedby={labelId} className={door}>
            {value}
          </Link>
        ) : field.onClick && !absent ? (
          <button
            type="button"
            aria-pressed={field.pressed}
            aria-describedby={labelId}
            onClick={field.onClick}
            className={cn(door, "w-[calc(100%+0.75rem)]")}
          >
            {value}
          </button>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
