import type { ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { TableEmptyState } from "../data-containers/table-states";
import { Text, Caption } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * What changed between two revisions (`C-RevisionCompare`).
 *
 * The ERP issues a new revision every time a quotation is renegotiated, and
 * "what did they change?" is the first question anybody asks about revision 3.
 * Without this the answer is two browser tabs and a finger on the screen.
 *
 * The decision that makes it useful: **it shows what changed, not everything.**
 * A diff of all forty fields buries the two that moved. Unchanged fields are
 * counted, not listed — the count is there so nobody wonders whether the
 * comparison ran.
 *
 * Added, removed and changed lines are three different facts and are drawn as
 * three, because "the discount changed" and "a line was deleted" have very
 * different consequences and a single "modified" flag hides which happened.
 *
 * The "nothing changed" state uses `TableEmptyState` (from
 * `../data-containers/table-states`).
 */

export type RevisionChange = {
  id: string;
  label: string;
  kind: "changed" | "added" | "removed";
  before?: ReactNode;
  after?: ReactNode;
};

export function RevisionCompare({
  fromLabel,
  toLabel,
  changes,
  /** How many fields were compared and found identical. */
  unchanged,
  labels,
  className,
}: {
  fromLabel: string;
  toLabel: string;
  changes: RevisionChange[];
  unchanged: number;
  labels?: Partial<Record<CompareLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };

  if (changes.length === 0) {
    return (
      <TableEmptyState
        title={text.identical}
        description={text.identicalHint
          .replace("{from}", fromLabel)
          .replace("{to}", toLabel)
          .replace("{count}", String(unchanged))}
      />
    );
  }

  return (
    <div
      className={cn("rounded-[var(--radius-card)] border border-border bg-surface", className)}
      data-component="revision-compare"
    >
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <Caption className="text-muted-foreground">{fromLabel}</Caption>
        <ArrowRight className="size-3.5 text-muted-foreground" />
        <Caption className="font-medium">{toLabel}</Caption>
        <span className="ml-auto text-xs text-muted-foreground">
          {text.summary
            .replace("{changed}", String(changes.length))
            .replace("{same}", String(unchanged))}
        </span>
      </div>

      <ul className="divide-y divide-border">
        {changes.map((change) => (
          <li key={change.id} className="px-4 py-3" data-kind={change.kind}>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-[var(--radius-badge)] px-1.5 py-0.5 text-mini font-medium",
                  change.kind === "added" && "bg-success/15 text-success-on-tint",
                  change.kind === "removed" && "bg-danger/12 text-danger-on-tint",
                  change.kind === "changed" && "bg-warning/15 text-warning-on-tint",
                )}
              >
                {text[change.kind]}
              </span>
              <Text className="text-sm font-medium">{change.label}</Text>
            </div>

            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {change.kind !== "added" ? (
                <Side label={fromLabel} value={change.before} muted />
              ) : (
                <span className="hidden sm:block" />
              )}
              {change.kind !== "removed" ? <Side label={toLabel} value={change.after} /> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Side({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: ReactNode;
  muted?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-input)] border border-border px-2 py-1.5",
        muted && "bg-surface-muted",
      )}
    >
      <Caption as="p" className="block text-muted-foreground">
        {label}
      </Caption>
      <div className={cn("text-sm", muted && "line-through opacity-70")}>{value ?? "—"}</div>
    </div>
  );
}

type CompareLabel = "added" | "changed" | "identical" | "identicalHint" | "removed" | "summary";

const DEFAULT_LABELS: Record<CompareLabel, string> = {
  added: "Added",
  changed: "Changed",
  identical: "Nothing changed",
  identicalHint: "{from} and {to} are identical across all {count} fields compared.",
  removed: "Removed",
  summary: "{changed} changed · {same} identical",
};
