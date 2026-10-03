import { CloudSlash, CloudCheck, ArrowsClockwise, Warning } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button, Text } from "@ozwals/ui";
import { useConnectionStatus } from "./use-connection-status";

type ConnectionLabel = "conflicts" | "offline" | "reconnecting" | "retry" | "review" | "sending";

const DEFAULT_LABELS: Record<ConnectionLabel, string> = {
  conflicts: "{count} could not be replayed — somebody changed them first",
  offline: "Offline · {count} waiting, kept on this device",
  reconnecting: "Reconnecting · {count} waiting",
  retry: "Try now",
  review: "Review them",
  sending: "Sending {count} queued",
};

export interface QueueEntry {
  /** True when replaying this entry collided with a newer server version. */
  conflict?: boolean;
}

/**
 * Whether the server can be reached, and what is waiting if it cannot
 * (`C-ConnectionStatus`).
 *
 * Permanent furniture on a screen with offline work queued, never a toast. A
 * toast about being offline is a message that appears once and is then wrong
 * for the next twenty minutes — and the reader who needs it most is the one
 * who looked away when it showed.
 *
 * It states the **depth**, not just the state. "Offline" tells somebody the
 * network is down; "Offline · 7 waiting" tells them how much they will lose
 * if they close the tab, which is the question they are actually asking.
 *
 * Connectivity is read from the real `useConnectionStatus` hook (see that
 * file); callers pass their own `queue`.
 */
export function ConnectionStatus({
  queue = [],
  onRetry,
  onReviewConflicts,
  labels,
  className,
}: {
  /** Entries waiting to be sent once back online. */
  queue?: QueueEntry[];
  onRetry?: () => void;
  onReviewConflicts?: () => void;
  labels?: Partial<Record<ConnectionLabel, string>>;
  className?: string;
}) {
  const state = useConnectionStatus();
  const text = { ...DEFAULT_LABELS, ...labels };

  const conflicts = queue.filter((entry) => entry.conflict).length;
  const online = state === "online";

  // Online with nothing waiting is the resting state, and the resting state
  // says nothing. A permanent green tick is a permanent piece of noise.
  if (online && queue.length === 0) return null;

  return (
    <div
      role="status"
      data-state={state}
      data-queued={queue.length}
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] border px-3 py-2",
        conflicts > 0
          ? "border-danger/30 bg-danger/10"
          : online
            ? "border-border bg-surface-muted"
            : "border-warning/30 bg-warning/10",
        className,
      )}
    >
      <Icon state={state} conflicts={conflicts} />
      <Text className="text-sm font-medium">
        {conflicts > 0
          ? text.conflicts.replace("{count}", String(conflicts))
          : online
            ? text.sending.replace("{count}", String(queue.length))
            : state === "reconnecting"
              ? text.reconnecting.replace("{count}", String(queue.length))
              : text.offline.replace("{count}", String(queue.length))}
      </Text>

      <div className="ml-auto flex items-center gap-2">
        {conflicts > 0 && onReviewConflicts ? (
          <Button type="button" size="sm" variant="outline" onClick={onReviewConflicts}>
            {text.review}
          </Button>
        ) : null}
        {!online && onRetry ? (
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            <ArrowsClockwise />
            {text.retry}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Icon({ state, conflicts }: { state: string; conflicts: number }) {
  const shared = "size-4 shrink-0";
  if (conflicts > 0) return <Warning weight="fill" className={cn(shared, "text-danger-on-tint")} />;
  if (state === "online") return <CloudCheck className={cn(shared, "text-muted-foreground")} />;
  if (state === "reconnecting")
    return <ArrowsClockwise className={cn(shared, "animate-spin text-warning-on-tint")} />;
  return <CloudSlash weight="fill" className={cn(shared, "text-warning-on-tint")} />;
}
