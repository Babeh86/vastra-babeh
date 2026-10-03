import { RecordLink } from "../cells/record-link";
import type { StatusTone } from "../cells/status-tone";
import { Caption } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * The documents around this one (`C-RelatedRecords`).
 *
 * Grouped by **relation**, not listed flat, because "what did this come from"
 * and "what came out of it" are different questions and the reader has one of
 * them at a time. A flat list makes them read every entry to find out which
 * direction each one points.
 *
 * A record the reader may not open arrives without a link — it is still shown,
 * because knowing it exists is often the point (`L-02.7`).
 */

export type RelatedRecord = {
  id: string;
  code: string;
  /** Omit when the reader may not open it. */
  to?: string;
  tone?: StatusTone;
  toneLabel?: string;
  /** A figure or date worth carrying beside the code. */
  detail?: string;
};

export type RelationGroup = {
  id: string;
  label: string;
  records: RelatedRecord[];
};

export function RelatedRecords({
  groups,
  emptyLabel,
  className,
}: {
  groups: RelationGroup[];
  emptyLabel: string;
  className?: string;
}) {
  const populated = groups.filter((group) => group.records.length > 0);

  if (populated.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  return (
    <div className={cn("space-y-4", className)} data-component="related-records">
      {populated.map((group) => (
        <div key={group.id}>
          <Caption className="text-muted-foreground">{group.label}</Caption>
          <ul className="mt-1.5 space-y-1">
            {group.records.map((record) => (
              <li key={record.id} className="flex items-baseline justify-between gap-3">
                <RecordLink
                  value={record.code}
                  to={record.to}
                  tone={record.tone}
                  toneLabel={record.toneLabel}
                />
                {record.detail ? (
                  <span className="shrink-0 text-mini text-muted-foreground">{record.detail}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
