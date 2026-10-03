import type { ReactNode } from "react";
import { Check, CaretLeft, CaretRight, Warning } from "@phosphor-icons/react";
import { Button, Text, Caption } from "@ozwals/ui";
import { cn } from "@ozwals/utils";

/**
 * A task with an order.
 *
 * Deliberately strict about three things:
 * - A step you cannot reach is not a step you can skip. Future steps are
 *   inert until the ones before them are valid; past steps stay reachable.
 * - Validation gates the step, not the finish. Discovering on step 5 that
 *   step 2 was wrong is the worst thing a wizard does.
 * - The last step is a review that shows what will happen, with a way back
 *   to each step, not a congratulation screen.
 *
 * Steps arrive as descriptors, so the caller decides what a step *is*; this
 * component only knows how to gate, count and navigate them.
 */
export type WizardStep = {
  id: string;
  label: string;
  /** One line under the heading: what this step is for. */
  hint?: string;
  /** What is wrong with this step right now. Empty means it is complete. */
  issues?: string[];
  content: ReactNode;
};

type WizardLabel = "back" | "cancel" | "next" | "progress" | "stepOf" | "stepProblems";

const DEFAULT_LABELS: Record<WizardLabel, string> = {
  back: "Back",
  cancel: "Cancel",
  next: "Next",
  progress: "Steps",
  stepOf: "Step {n} of {total}",
  stepProblems: "Finish this step first",
};

export function Wizard({
  steps,
  activeId,
  onStepChange,
  onFinish,
  finishLabel,
  onCancel,
  labels,
  className,
}: {
  steps: WizardStep[];
  activeId: string;
  onStepChange: (id: string) => void;
  /** The final commit. Enabled only when every step is clean. */
  onFinish: () => void;
  finishLabel: string;
  onCancel?: () => void;
  labels?: Partial<Record<WizardLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const index = Math.max(
    0,
    steps.findIndex((step) => step.id === activeId),
  );
  const active = steps[index];

  const issuesOf = (step: WizardStep) => step.issues ?? [];
  const clean = (step: WizardStep) => issuesOf(step).length === 0;

  const firstBroken = steps.findIndex((step) => !clean(step));
  const reachable = firstBroken === -1 ? steps.length - 1 : firstBroken;
  const allClean = firstBroken === -1;

  return (
    <div className={cn("space-y-4", className)} data-component="wizard">
      <ol className="flex flex-wrap gap-1" aria-label={text.progress}>
        {steps.map((step, at) => {
          const done = at < index && clean(step);
          const current = at === index;
          const locked = at > reachable;
          return (
            <li key={step.id} className="flex items-center">
              <button
                type="button"
                disabled={locked}
                aria-current={current ? "step" : undefined}
                data-state={done ? "done" : current ? "current" : locked ? "locked" : "open"}
                onClick={() => onStepChange(step.id)}
                className={cn(
                  "flex items-center gap-2 rounded-[var(--radius-button)] px-3 py-2 text-sm transition-colors",
                  current && "bg-primary/10 font-medium text-foreground",
                  !current && !locked && "text-muted-foreground hover:bg-interactive-hover",
                  locked && "cursor-not-allowed text-muted-foreground/50",
                )}
              >
                <span
                  className={cn(
                    "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px]",
                    done && "bg-success text-success-foreground",
                    current && "bg-primary text-primary-foreground",
                    !done && !current && "border border-border",
                  )}
                >
                  {done ? <Check weight="bold" className="size-3" /> : at + 1}
                </span>
                {step.label}
              </button>
              {at < steps.length - 1 ? (
                <CaretRight className="size-3 shrink-0 text-muted-foreground/50" aria-hidden />
              ) : null}
            </li>
          );
        })}
      </ol>

      <section
        aria-labelledby={`wizard-${active.id}`}
        className="rounded-[var(--radius-card)] border border-border bg-surface p-5"
      >
        <Caption as="h2" id={`wizard-${active.id}`} className="block text-muted-foreground">
          {text.stepOf.replace("{n}", String(index + 1)).replace("{total}", String(steps.length))}
        </Caption>
        <Text className="mt-1 text-base font-semibold">{active.label}</Text>
        {active.hint ? (
          <Text className="mt-0.5 text-sm text-muted-foreground">{active.hint}</Text>
        ) : null}

        <div className="mt-4">{active.content}</div>

        {issuesOf(active).length > 0 ? (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius-card)] border border-danger/25 bg-danger/10 px-3 py-2"
          >
            <div className="flex items-center gap-2 text-danger-on-tint">
              <Warning weight="fill" className="size-4 shrink-0" />
              <Text className="font-medium">{text.stepProblems}</Text>
            </div>
            <ul className="mt-1.5 space-y-0.5">
              {issuesOf(active).map((issue) => (
                <li key={issue} className="text-sm text-danger-on-tint">
                  {issue}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {onCancel ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {text.cancel}
          </Button>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={index === 0}
            onClick={() => onStepChange(steps[index - 1].id)}
          >
            <CaretLeft />
            {text.back}
          </Button>

          {index < steps.length - 1 ? (
            <Button
              type="button"
              size="sm"
              disabled={!clean(active)}
              onClick={() => onStepChange(steps[index + 1].id)}
            >
              {text.next}
              <CaretRight />
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={!allClean} onClick={onFinish}>
              {finishLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
