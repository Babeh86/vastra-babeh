import { EMPTY, useFormatters, cn } from "@ozwals/utils";
import { FIGURE_TONE, type FigureTone } from "./figure-style";

/**
 * A date, and which kind it is.
 *
 * The distinction the type system cannot make for us: a **work date** is a
 * day as written — a due date, an issue date — and is the same day in every
 * office. An **instant** is a moment, stored in UTC and rendered in the
 * company timezone. Converting a work date through a timezone moves it, and
 * the bug appears only for users in another office, which is how it
 * survives. This is the timezone-bug-prevention mechanism — `kind` decides
 * which of `useFormatters().formatDate` / `formatDateTime` is used, and the
 * two are never collapsed into one call.
 */
export function DateValue({
  value,
  kind = "work",
  length = "short",
  relative = false,
  tone,
  size = "default",
  block = false,
  className,
}: {
  value: string | number | Date | null | undefined;
  /** `work` = a day as written. `instant` = a moment in time. */
  kind?: "work" | "instant";
  length?: "short" | "long";
  /** Show "2 days ago" when inside a week, with the date in the tooltip. */
  relative?: boolean;
  /** `muted` for a date that is context under something else. */
  tone?: FigureTone;
  /** `xs` for a secondary line under a number in a cell. */
  size?: "default" | "xs";
  /** On its own line under what it dates. */
  block?: boolean;
  className?: string;
}) {
  const { formatDate, formatDateTime, formatRelativeTime } = useFormatters();

  if (value === null || value === undefined || value === "") {
    return <span className={cn("text-muted-foreground", className)}>{EMPTY}</span>;
  }

  const absolute = kind === "instant" ? formatDateTime(value, length) : formatDate(value, length);
  const near = relative ? formatRelativeTime(value) : null;

  return (
    <span
      // The absolute value is always reachable. A relative phrase is easier
      // to read and impossible to reconcile against a document.
      title={absolute}
      className={cn(
        "whitespace-nowrap",
        block && "block",
        size === "xs" && "text-xs",
        tone && FIGURE_TONE[tone],
        className,
      )}
      data-cell="date"
    >
      {near ?? absolute}
    </span>
  );
}
