import { Check, X } from "@phosphor-icons/react";
import { EMPTY, cn } from "@ozwals/utils";

/**
 * Yes or no, drawn the same way everywhere.
 *
 * Never a bare checkbox glyph in a data column: a checkbox means "you may
 * change this", and a column of them invites clicks that do nothing. This is
 * a value, so it reads as one — and it carries text for anyone who cannot see
 * the mark.
 */
export function BooleanCell({
  value,
  labels,
  className,
}: {
  value: boolean | null | undefined;
  /** Words for the two states, in the reader's language. */
  labels: { yes: string; no: string };
  className?: string;
}) {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">{EMPTY}</span>;
  }

  const Icon = value ? Check : X;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5",
        value ? "text-success-on-tint" : "text-muted-foreground",
        className,
      )}
      data-cell="boolean"
    >
      <Icon className="size-3.5 shrink-0" weight="bold" aria-hidden />
      {value ? labels.yes : labels.no}
    </span>
  );
}
