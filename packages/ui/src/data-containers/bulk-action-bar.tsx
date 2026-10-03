import type { ReactNode } from "react";
import { CheckCircle, WarningCircle, X } from "@phosphor-icons/react";
import { Button } from "../button";
import { Text } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * What is selected, and what can be done to all of it.
 *
 * The bar exists to answer three questions without the reader counting
 * anything: how many are selected, what "all" currently means, and how to
 * stop. The clear button is not a courtesy — a selection someone cannot see
 * the edge of is a selection they will act on by accident.
 *
 * Two rules do most of the work here:
 *
 * - The header checkbox selects the page, and says so. Selecting the whole
 *   filtered set is a second, explicit affordance naming its own count.
 * - An action is offered only when it is valid for every selected record.
 *   Where it is valid for some, it says how many before it runs — never
 *   after.
 */

export type BulkAction = {
  id: string;
  label: string;
  icon?: ReactNode;
  /**
   * How many of the selection this action can actually be applied to. When
   * it is short of the total, the button says so before it runs.
   */
  eligible?: number;
  destructive?: boolean;
  onRun: () => void;
};

export function BulkActionBar({
  count,
  actions,
  onClear,
  /** Offered when the filtered set is larger than the page. */
  selectAll,
  labels,
  className,
}: {
  count: number;
  actions: BulkAction[];
  onClear: () => void;
  selectAll?: { total: number; selected: boolean; onToggle: () => void };
  labels?: Partial<Record<BulkLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  if (count === 0) return null;

  return (
    <div
      role="region"
      aria-label={text.region}
      data-component="bulk-action-bar"
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-primary/30 bg-primary/8 px-3 py-2",
        className,
      )}
    >
      <Text className="text-sm font-medium">{text.selected.replace("{count}", String(count))}</Text>

      {selectAll ? (
        <Button type="button" variant="ghost" size="sm" onClick={selectAll.onToggle}>
          {selectAll.selected
            ? text.clearAll
            : text.selectAll.replace("{total}", String(selectAll.total))}
        </Button>
      ) : null}

      <div className="ml-auto flex flex-wrap items-center gap-2">
        {actions.map((action) => {
          const partial = action.eligible !== undefined && action.eligible < count;
          return (
            <Button
              key={action.id}
              type="button"
              size="sm"
              variant={action.destructive ? "outline" : "secondary"}
              // Nothing to apply it to is a disabled button with a reason on
              // it, not a button that runs and reports nothing.
              disabled={action.eligible === 0}
              title={
                partial
                  ? text.partialHint
                      .replace("{eligible}", String(action.eligible))
                      .replace("{count}", String(count))
                  : undefined
              }
              onClick={action.onRun}
            >
              {action.icon}
              {action.label}
              {partial ? (
                <span className="ml-1 text-xs opacity-80">
                  {text.ofCount
                    .replace("{eligible}", String(action.eligible))
                    .replace("{count}", String(count))}
                </span>
              ) : null}
            </Button>
          );
        })}

        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          <X />
          {text.clear}
        </Button>
      </div>
    </div>
  );
}

export type BulkOutcome = {
  /** The record, named the way the reader knows it — a code, not an id. */
  label: string;
  status: "done" | "failed" | "skipped";
  /** Why it failed or was skipped. Required for anything but `done`. */
  reason?: string;
};

/**
 * What actually happened, per record.
 *
 * "Some records could not be updated" must not ship. It leaves the reader
 * with a worse problem than they started with: they now know something is
 * wrong and have no way to find out what, so the only safe move is to check
 * all two hundred by hand.
 *
 * Skipped is its own outcome and not a failure. A record the reader lacks
 * permission for did not break — it was never theirs to change — and calling
 * that an error sends people looking for a bug that is not there.
 */
export function BulkResult({
  outcomes,
  onRetryFailed,
  onDismiss,
  labels,
  className,
}: {
  outcomes: BulkOutcome[];
  /** Retry exactly the failures, as a set. */
  onRetryFailed?: () => void;
  onDismiss?: () => void;
  labels?: Partial<Record<BulkLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const done = outcomes.filter((outcome) => outcome.status === "done").length;
  const problems = outcomes.filter((outcome) => outcome.status !== "done");
  const failed = problems.filter((outcome) => outcome.status === "failed").length;

  return (
    <div
      role="status"
      data-component="bulk-result"
      data-failed={failed > 0 || undefined}
      className={cn(
        "rounded-[var(--radius-card)] border px-3 py-2.5",
        failed > 0 ? "border-danger/25 bg-danger/10" : "border-success/25 bg-success/10",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        {failed > 0 ? (
          <WarningCircle weight="fill" className="mt-0.5 size-4 shrink-0 text-danger-on-tint" />
        ) : (
          <CheckCircle weight="fill" className="mt-0.5 size-4 shrink-0 text-success-on-tint" />
        )}
        <div className="min-w-0 flex-1">
          <Text
            className={cn(
              "font-medium",
              failed > 0 ? "text-danger-on-tint" : "text-success-on-tint",
            )}
          >
            {text.summary
              .replace("{done}", String(done))
              .replace("{total}", String(outcomes.length))}
          </Text>

          {problems.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {problems.map((outcome) => (
                <li key={outcome.label} className="text-sm" data-status={outcome.status}>
                  <span className="font-medium">{outcome.label}</span>
                  <span className="text-muted-foreground">
                    {" — "}
                    {outcome.status === "skipped" ? text.skipped : text.failedLabel}
                    {outcome.reason ? `: ${outcome.reason}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {onRetryFailed && failed > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={onRetryFailed}
            >
              {text.retryFailed.replace("{failed}", String(failed))}
            </Button>
          ) : null}
        </div>
        {onDismiss ? (
          <Button
            type="button"
            variant="ghost"
            size="iconSm"
            aria-label={text.dismiss}
            onClick={onDismiss}
          >
            <X />
          </Button>
        ) : null}
      </div>
    </div>
  );
}

type BulkLabel =
  | "clear"
  | "clearAll"
  | "dismiss"
  | "failedLabel"
  | "ofCount"
  | "partialHint"
  | "region"
  | "retryFailed"
  | "selectAll"
  | "selected"
  | "skipped"
  | "summary";

const DEFAULT_LABELS: Record<BulkLabel, string> = {
  clear: "Clear selection",
  clearAll: "Clear selection",
  dismiss: "Dismiss",
  failedLabel: "failed",
  ofCount: "({eligible}/{count})",
  partialHint: "Applies to {eligible} of the {count} selected.",
  region: "Bulk actions",
  retryFailed: "Retry the {failed} that failed",
  selectAll: "Select all {total} matching",
  selected: "{count} selected on this page",
  skipped: "skipped",
  summary: "{done} of {total} done",
};
