import { Fragment } from "react";
import { Caption, Text } from "../typography";
import { UserCell } from "../cells/user-cell";
import { cn } from "@ozwals/utils";

/**
 * Who did what, and when (`C-ActivityTrail`).
 *
 * Grouped by day, because that is how people look for something: "it was
 * Tuesday" is the memory they arrive with, not a timestamp. Within a day the
 * order is newest first, since the last thing that happened is the reason most
 * people opened the trail.
 *
 * Entries are data — the system does not know what a "decided" entry means, and
 * a product supplies both the label and the tone. An entry may carry an amount,
 * and many do not, so the layout cannot assume a money column.
 */

export type ActivityEntry = {
  id: string;
  /** Already formatted by the product: it owns the timezone (`F-13`). */
  day: string;
  time: string;
  actor: string;
  actorRole?: string;
  summary: string;
  /** A figure the entry is about — a payment, an adjustment. */
  amount?: React.ReactNode;
};

export function ActivityTrail({
  entries,
  emptyLabel,
  className,
}: {
  entries: ActivityEntry[];
  emptyLabel: string;
  className?: string;
}) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  const days = groupByDay(entries);

  return (
    <div className={cn("space-y-5", className)} data-component="activity-trail">
      {days.map(([day, dayEntries]) => (
        <Fragment key={day}>
          <Caption className="sticky top-0 block bg-surface py-1 text-muted-foreground">
            {day}
          </Caption>
          <ol className="space-y-3">
            {dayEntries.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-start gap-3">
                <span className="w-12 shrink-0 pt-0.5 text-mini numeric text-muted-foreground">
                  {entry.time}
                </span>
                <span className="min-w-0 flex-1">
                  <Text className="text-sm">{entry.summary}</Text>
                  <span className="mt-1 block">
                    <UserCell name={entry.actor} role={entry.actorRole} />
                  </span>
                </span>
                {entry.amount ? <span className="shrink-0">{entry.amount}</span> : null}
              </li>
            ))}
          </ol>
        </Fragment>
      ))}
    </div>
  );
}

function groupByDay(entries: ActivityEntry[]) {
  const days = new Map<string, ActivityEntry[]>();
  for (const entry of entries) {
    const list = days.get(entry.day) ?? [];
    list.push(entry);
    days.set(entry.day, list);
  }
  return [...days];
}
