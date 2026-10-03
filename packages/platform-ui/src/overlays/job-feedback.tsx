import { CheckCircle, Prohibit, WarningCircle, X } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { cn } from "@ozwals/utils";
import { Button, Caption, Text } from "@ozwals/ui";

export interface Job {
  id: string;
  /** The reader's words for what is happening — "Exporting 240 invoices", never "POST /exports". */
  label: string;
  state: "running" | "done" | "failed" | "cancelled";
  /** 0-100, or `null` when the server cannot say (draws an indeterminate bar). */
  progress?: number | null;
  done?: number;
  total?: number;
  error?: string;
  /** Where the finished job's output lives. */
  resultHref?: string;
  /** Present only while the job can still be stopped. */
  cancel?: () => void;
}

type JobLabel = "cancel" | "dismiss" | "ofTotal" | "open" | "region" | "working";

const DEFAULT_LABELS: Record<JobLabel, string> = {
  cancel: "Cancel",
  dismiss: "Dismiss",
  ofTotal: "{done} of {total}",
  open: "Open the result",
  region: "Background work",
  working: "Working…",
};

/**
 * Long-running work, and where to find it (`C-JobFeedback`).
 *
 * The rule this implements is short and the reason is not: a request that can
 * take more than about two seconds gets job feedback, **not a spinner**, and
 * it must survive navigating away from the page that started it.
 *
 * People do not sit and watch. They start an export, go and do something
 * else, and come back — and a spinner inside the page they left took the only
 * record of the work with it. So the tray is meant to be mounted once, above
 * the router: the page that started a job is just the first place it was
 * visible, not the only one.
 *
 * Three things it must do that a spinner does not:
 *
 * - **Say what is happening in the reader's words**, not the endpoint's.
 * - **Be cancellable while it still can be**, and stop offering that the
 *   moment it cannot — a cancel button that does nothing is worse than none.
 * - **Lead to the result.** A job that finishes and says only "Done" makes
 *   the reader hunt for what they asked for.
 *
 * `jobs` and `onDismiss` are plain props — the caller owns where jobs live (a
 * context, a query cache, or literally a `useState` at the shell root) and
 * this component only renders them. Jobs are deliberately not persisted
 * either way: a job is a request in flight against a server that has no idea
 * the tab closed, so restoring one from storage would show progress for work
 * nobody is doing.
 */
export function JobTray({
  jobs,
  onDismiss,
  labels,
}: {
  jobs: Job[];
  onDismiss: (id: string) => void;
  labels?: Partial<Record<JobLabel, string>>;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };

  if (jobs.length === 0) return null;

  return (
    <div
      // Above the page, below a dialog: work in progress must not cover a
      // decision somebody is being asked to make.
      className="fixed bottom-4 right-4 z-sticky flex w-80 flex-col gap-2"
      role="region"
      aria-label={text.region}
      data-component="job-tray"
    >
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} onDismiss={() => onDismiss(job.id)} text={text} />
      ))}
    </div>
  );
}

function JobCard({
  job,
  onDismiss,
  text,
}: {
  job: Job;
  onDismiss: () => void;
  text: Record<JobLabel, string>;
}) {
  const finished = job.state !== "running";

  return (
    <div
      data-state={job.state}
      className={cn(
        "rounded-[var(--radius-card)] border bg-surface-elevated p-3 shadow-[var(--shadow-soft)]",
        job.state === "failed" ? "border-danger/30" : "border-border",
      )}
    >
      <div className="flex items-start gap-2">
        <StateIcon state={job.state} />
        <div className="min-w-0 flex-1">
          <Text className="text-sm font-medium">{job.label}</Text>

          {job.state === "running" ? (
            <>
              <Caption as="p" className="mt-0.5 block text-muted-foreground">
                {job.total !== undefined
                  ? text.ofTotal
                      .replace("{done}", String(job.done ?? 0))
                      .replace("{total}", String(job.total))
                  : text.working}
              </Caption>
              {/* An indeterminate bar when the server cannot say, rather than
                  a percentage invented to look reassuring. */}
              <div
                role="progressbar"
                aria-valuenow={job.progress ?? undefined}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={job.label}
                className="mt-2 h-1 overflow-hidden rounded-full bg-border"
              >
                <div
                  className={cn("h-full bg-primary", job.progress == null && "w-1/3 animate-pulse")}
                  style={job.progress == null ? undefined : { width: `${job.progress}%` }}
                />
              </div>
            </>
          ) : null}

          {job.state === "failed" && job.error ? (
            <Text className="mt-0.5 text-sm text-danger-on-tint">{job.error}</Text>
          ) : null}

          <div className="mt-2 flex items-center gap-2">
            {job.state === "running" && job.cancel ? (
              <Button type="button" variant="outline" size="sm" onClick={job.cancel}>
                {text.cancel}
              </Button>
            ) : null}
            {finished && job.resultHref ? (
              <Button asChild size="sm" variant="outline">
                <Link to={job.resultHref}>{text.open}</Link>
              </Button>
            ) : null}
          </div>
        </div>

        {finished ? (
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

function StateIcon({ state }: { state: Job["state"] }) {
  const shared = "mt-0.5 size-4 shrink-0";
  if (state === "done")
    return <CheckCircle weight="fill" className={cn(shared, "text-success-on-tint")} />;
  if (state === "failed")
    return <WarningCircle weight="fill" className={cn(shared, "text-danger-on-tint")} />;
  if (state === "cancelled")
    return <Prohibit weight="fill" className={cn(shared, "text-muted-foreground")} />;
  return <span className={cn(shared, "block rounded-full border-2 border-primary/40")} />;
}
