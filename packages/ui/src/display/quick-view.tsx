import type { ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../popover";
import { Text, Caption } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * A record, without leaving the one you are on (`C-QuickView`).
 *
 * The narrow case `C-SidePeek` does not cover. A peek is a surface the reader
 * *opens*, from a row, to work with a record; a quick view answers a much
 * smaller question — **who is this, what state is it in** — about a reference
 * mentioned in passing: the customer named on an invoice, the part behind a
 * line, the person who approved something.
 *
 * Three rules keep the distinction from collapsing:
 *
 * - **It is opened by a click, never by hover.** A hover card does not exist on
 *   a touch device and ambushes anybody moving a pointer across a table.
 * - **It is read-only.** The moment it needs an action beyond "open the record"
 *   it has become a peek, and a popover is the wrong container for work.
 * - **It always offers the record itself.** A summary with no way through is a
 *   dead end the reader has to back out of.
 */

export function QuickView({
  title,
  subtitle,
  facts,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  /** Four at most. Past that this is the record's own page. */
  facts: { id: string; label: string; value: ReactNode }[];
  /** The way through to the record. Required — a summary with no exit is a dead end. */
  action: ReactNode;
  /** The trigger: whatever mentions the record. */
  children: ReactNode;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "rounded-[var(--radius-button)] underline decoration-dotted decoration-from-font underline-offset-4 outline-none",
          "hover:decoration-solid focus-visible:ring-2 focus-visible:ring-primary/35",
          className,
        )}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="start" data-component="quick-view">
        <Text className="text-sm font-semibold">{title}</Text>
        {subtitle ? (
          <Caption as="p" className="block text-muted-foreground">
            {subtitle}
          </Caption>
        ) : null}

        <dl className="mt-3 space-y-1.5">
          {facts.slice(0, 4).map((fact) => (
            <div key={fact.id} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-muted-foreground">{fact.label}</dt>
              <dd className="min-w-0 text-right">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-3 border-t border-border pt-2">{action}</div>
      </PopoverContent>
    </Popover>
  );
}
