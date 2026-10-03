import { Warning, WarningCircle } from "@phosphor-icons/react";
import { Text } from "@ozwals/ui";
import { cn } from "@ozwals/utils";

/**
 * Several things are wrong, and each one is somewhere else on the page.
 *
 * The part that earns its place is the linking. A summary that lists problems
 * without taking the reader to them is a second thing to read before the work
 * starts — on a 200-line document, "line 147 has no price" is unusable unless
 * clicking it goes to line 147.
 */

export type MessageIssue = {
  id: string;
  /** What is wrong, and what to do about it. */
  message: string;
  /** Where it is. `#id` of the field, row, or section at fault. */
  target?: string;
  /** A blocker stops the action; a warning does not. */
  severity?: "blocking" | "warning";
};

export function MessageSummary({
  issues,
  title,
  onNavigate,
  className,
}: {
  issues: MessageIssue[];
  title?: string;
  /** Overrides the default focus-and-scroll, for a virtualized list. */
  onNavigate?: (issue: MessageIssue) => void;
  className?: string;
}) {
  if (issues.length === 0) return null;

  const blocking = issues.filter((issue) => issue.severity !== "warning").length;
  const warnings = issues.length - blocking;
  // Only warnings is a different message from problems: nothing is stopped,
  // so it must not look like something is. Red is kept for what blocks.
  const onlyWarnings = blocking === 0;
  const tone = onlyWarnings ? TONE.warning : TONE.blocking;
  const Icon = onlyWarnings ? Warning : WarningCircle;

  function go(issue: MessageIssue) {
    if (onNavigate) return onNavigate(issue);
    if (!issue.target) return;
    const element = document.querySelector<HTMLElement>(issue.target);
    if (!element) return;
    element.scrollIntoView({ block: "center", behavior: "smooth" });
    // Focus, not just scroll: a keyboard reader arrives where the eye does.
    element.focus({ preventScroll: true });
  }

  return (
    <div
      role={onlyWarnings ? "status" : "alert"}
      data-state={onlyWarnings ? "warning" : "invalid"}
      className={cn("rounded-[var(--radius-card)] border px-3 py-2.5", tone.frame, className)}
    >
      <div className={cn("flex items-center gap-2", tone.text)}>
        <Icon className="size-4 shrink-0" weight="fill" />
        <Text className="font-medium">{title ?? defaultTitle(blocking, warnings)}</Text>
      </div>
      <ul className="mt-2 space-y-1">
        {issues.map((issue) => {
          const itemTone = issue.severity === "warning" ? TONE.warning : TONE.blocking;
          return (
            <li key={issue.id} className="flex items-start gap-1.5" data-severity={issue.severity}>
              {/* In a mixed list the warnings say so in a glyph as well as a
                  colour — colour alone carries no meaning (PRINSIP §4). */}
              {!onlyWarnings && issue.severity === "warning" ? (
                <Warning className={cn("mt-0.5 size-3.5 shrink-0", itemTone.text)} aria-hidden />
              ) : null}
              {issue.target || onNavigate ? (
                <button
                  type="button"
                  onClick={() => go(issue)}
                  className={cn(
                    "text-left text-sm underline underline-offset-2 hover:no-underline",
                    itemTone.text,
                  )}
                >
                  {issue.message}
                </button>
              ) : (
                <Text className={cn("text-sm", itemTone.text)}>{issue.message}</Text>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const TONE = {
  blocking: { frame: "border-danger/25 bg-danger/10", text: "text-danger-on-tint" },
  warning: { frame: "border-warning/30 bg-warning/10", text: "text-warning-on-tint" },
} as const;

function defaultTitle(blocking: number, warnings: number) {
  const problems = `${blocking} ${blocking === 1 ? "problem" : "problems"} to fix`;
  const cautions = `${warnings} ${warnings === 1 ? "warning" : "warnings"}`;
  if (blocking === 0) return cautions;
  return warnings === 0 ? problems : `${problems} · ${cautions}`;
}
