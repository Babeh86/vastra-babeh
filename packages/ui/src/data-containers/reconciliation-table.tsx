import { useState, type ReactNode } from "react";
import { CheckCircle, Warning } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { StatusBadge } from "../display/status-badge";
import { Text } from "../typography";
import { DisclosureToggle } from "../object-components/disclosure-toggle";

/**
 * Two or more sides of the same fact, held against each other
 * (`C-ReconciliationTable`).
 *
 * A reconciliation is not a table of records. It is a table of **claims about
 * the same thing** — what was ordered, what arrived, what was invoiced; what
 * the book says, what the shelf holds — and the only column anyone reads first
 * is the disagreement. Everything here follows from that:
 *
 * - **The variance is a column, not a calculation the reader performs.** Two
 *   figures side by side make the reader do arithmetic on forty rows; the one
 *   that matters is the difference.
 * - **Matched rows are quiet, and stay.** Hiding them makes the total
 *   unverifiable — a reader cannot tell whether fifteen rows matched or whether
 *   fifteen rows were never loaded.
 * - **A variance is resolved or accepted, never dismissed.** An accepted one
 *   carries a reason, because "somebody decided this was fine" is the question
 *   an auditor asks six months later.
 *
 * The component owns none of that policy. It renders the sides, the variance
 * and the state; the product decides what counts as a variance and what may be
 * accepted.
 */

export type ReconciliationSide = {
  id: string;
  label: string;
};

export type ReconciliationRowState = "match" | "variance" | "accepted" | "blocked";

export type ReconciliationRow = {
  id: string;
  label: ReactNode;
  /** Keyed by side id. A side with nothing to say renders empty, not zero. */
  values: Record<string, ReactNode>;
  variance: ReactNode;
  state: ReconciliationRowState;
  /** Why an accepted variance was accepted. */
  reason?: string;
  /**
   * Words for this row's state when the table-wide label is not the truth
   * of it — a line still waiting to be counted is a `variance` in tone, but
   * "Not counted" rather than "Variance" in words.
   */
  stateLabel?: string;
};

type ReconciliationLabels = {
  item: string;
  variance: string;
  state: Record<ReconciliationRowState, string>;
  resolve?: string;
  /** With `collapseMatches`: "Show 12 matching lines". */
  showMatches?: (count: number) => string;
  hideMatches?: string;
};

const STATE_TONE = {
  match: "success",
  variance: "warning",
  accepted: "info",
  blocked: "danger",
} as const;

export function ReconciliationTable({
  sides,
  rows,
  labels,
  onResolve,
  emptyLabel,
  collapseMatches = false,
  className,
}: {
  sides: ReconciliationSide[];
  rows: ReconciliationRow[];
  labels: ReconciliationLabels;
  /** Offered only on rows the product says may be resolved. */
  onResolve?: (rowId: string) => void;
  emptyLabel: string;
  /**
   * Folds the matched rows behind "Show N matching lines" — for a count of
   * two hundred lines where six differ. The **count** stays on screen, which
   * is what keeps the total verifiable: the reader still sees that the other
   * rows exist and matched, rather than wondering whether they were loaded.
   */
  collapseMatches?: boolean;
  className?: string;
}) {
  const [showMatches, setShowMatches] = useState(false);

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  const unresolved = rows.filter((row) => row.state === "variance" || row.state === "blocked");
  const matched = rows.filter((row) => row.state === "match").length;
  const folded = collapseMatches && !showMatches;
  const visible = folded ? rows.filter((row) => row.state !== "match") : rows;

  return (
    <div
      className={cn("overflow-x-auto", className)}
      data-component="reconciliation-table"
      data-unresolved={unresolved.length || undefined}
    >
      <table className="w-full min-w-[36rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left">
            <th className="px-3 py-2 font-medium text-muted-foreground">{labels.item}</th>
            {sides.map((side) => (
              <th key={side.id} className="px-3 py-2 text-right font-medium text-muted-foreground">
                {side.label}
              </th>
            ))}
            <th className="px-3 py-2 text-right font-medium text-muted-foreground">
              {labels.variance}
            </th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <ReconciliationRowView
              key={row.id}
              row={row}
              sides={sides}
              labels={labels}
              onResolve={onResolve}
            />
          ))}
        </tbody>
      </table>
      {collapseMatches && matched > 0 ? (
        <DisclosureToggle
          open={showMatches}
          onOpenChange={setShowMatches}
          showLabel={labels.showMatches?.(matched) ?? `Show ${matched} matching lines`}
          hideLabel={labels.hideMatches ?? "Hide matching lines"}
          className="ml-0.5 mt-2"
        />
      ) : null}
    </div>
  );
}

/**
 * Satu baris, dipisah dari tabelnya.
 *
 * Bukan pemecahan demi panjang berkas: sebuah baris rekonsiliasi punya empat
 * keadaan dan sebuah tombol bersyarat, dan itu cukup keputusan untuk dibaca
 * sendiri tanpa header tabel di sekelilingnya.
 */
function ReconciliationRowView({
  row,
  sides,
  labels,
  onResolve,
}: {
  row: ReconciliationRow;
  sides: ReconciliationSide[];
  labels: ReconciliationLabels;
  onResolve?: (rowId: string) => void;
}) {
  return (
    <tr
      className={cn(
        "border-b border-border/60 last:border-0",
        // The disagreement is what the reader came for. A matched row
        // is still there and still readable; it just stops competing.
        row.state === "match" && "text-muted-foreground",
      )}
    >
      <td className="px-3 py-2">{row.label}</td>
      {sides.map((side) => (
        <td key={side.id} className="px-3 py-2 text-right numeric">
          {row.values[side.id] ?? ""}
        </td>
      ))}
      <td className="px-3 py-2 text-right numeric">{row.variance}</td>
      <td className="px-3 py-2">
        <span className="flex items-center justify-end gap-2">
          <StatusBadge
            label={row.stateLabel ?? labels.state[row.state]}
            tone={STATE_TONE[row.state]}
          />
          {row.reason ? (
            <Text className="text-mini text-muted-foreground">{row.reason}</Text>
          ) : null}
          {onResolve && (row.state === "variance" || row.state === "blocked") ? (
            <button
              type="button"
              className="text-mini text-primary underline-offset-2 hover:underline"
              onClick={() => onResolve(row.id)}
            >
              {labels.resolve}
            </button>
          ) : null}
        </span>
      </td>
    </tr>
  );
}

/** The headline: whether this reconciliation is finished. */
export function ReconciliationSummary({
  rows,
  labels,
}: {
  rows: ReconciliationRow[];
  labels: { clean: string; outstanding: string };
}) {
  const outstanding = rows.filter(
    (row) => row.state === "variance" || row.state === "blocked",
  ).length;

  return (
    <p className="flex items-center gap-2 text-sm">
      {outstanding === 0 ? (
        <CheckCircle className="size-4 text-success" />
      ) : (
        <Warning className="size-4 text-warning" />
      )}
      {outstanding === 0 ? labels.clean : labels.outstanding}
    </p>
  );
}
