import { Check, Prohibit, X } from "@phosphor-icons/react";
import { Caption, Text } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * Where a record is in its life (`C-WorkflowStepper`).
 *
 * Stages arrive as data. The system never learns that "approved" comes after
 * "sent" — a product supplies the order and the state, and this draws it. That
 * is what lets a quotation, a POS receipt and a work order share one component.
 *
 * The state that matters most is `blocked`. A lifecycle is not a progress bar:
 * a rejected approval **happened**, and drawing it as "not there yet" is a lie
 * about the record. A stage after a rejection is `skipped`, not pending —
 * pending implies it is still coming.
 */

export type StageState = "done" | "current" | "pending" | "skipped" | "blocked";

export type WorkflowStage = {
  /** Stable id — compare against this, never against the label. */
  id: string;
  label: string;
  state: StageState;
  /** When it happened, already formatted by the product. */
  at?: string;
  by?: string;
};

const DOT: Record<StageState, string> = {
  done: "border-success bg-success text-success-foreground",
  current: "border-primary bg-primary text-primary-foreground",
  pending: "border-border bg-surface text-muted-foreground",
  skipped: "border-dashed border-border bg-surface text-muted-foreground",
  blocked: "border-danger bg-danger text-danger-foreground",
};

const LINE: Record<StageState, string> = {
  done: "bg-success",
  current: "bg-border",
  pending: "bg-border",
  skipped: "bg-border",
  blocked: "bg-danger",
};

export function WorkflowStepper({
  stages,
  orientation = "horizontal",
  className,
}: {
  stages: WorkflowStage[];
  orientation?: "horizontal" | "vertical";
  className?: string;
}) {
  if (stages.length === 0) return null;

  // `horizontal` used to be `flex overflow-x-auto` unconditionally: at mobile
  // widths the row never fit, so the reader either scrolled sideways to find
  // the active stage or lost the tail end of it off the edge of the screen.
  // Below `sm` it now renders exactly like `vertical` (stacked, one stage per
  // line); at `sm` and up it becomes the original horizontal row. `vertical`
  // itself is unchanged at every width — it was never the broken one.
  const horizontal = orientation === "horizontal";

  return (
    <ol
      className={cn(horizontal ? "flex flex-col sm:flex-row sm:overflow-x-auto" : "space-y-0", className)}
      data-component="workflow-stepper"
    >
      {stages.map((stage, index) => (
        <li
          key={stage.id}
          data-state={stage.state}
          className={cn(
            "relative flex gap-3 pb-5 last:pb-0",
            horizontal && "sm:min-w-32 sm:flex-1 sm:flex-col sm:gap-2 sm:pb-0",
          )}
        >
          <span className={cn("flex flex-col items-center", horizontal && "sm:flex-row")}>
            <Mark stage={stage} />
            {index < stages.length - 1 ? (
              <span className={cn("w-px flex-1", horizontal && "sm:h-px sm:w-auto", LINE[stage.state])} />
            ) : null}
          </span>

          <span className={cn("min-w-0", horizontal && "sm:pr-3")}>
            <Text
              className={cn(
                "text-sm",
                stage.state === "current" && "font-medium",
                (stage.state === "pending" || stage.state === "skipped") && "text-muted-foreground",
                stage.state === "skipped" && "line-through",
              )}
            >
              {stage.label}
            </Text>
            {stage.at || stage.by ? (
              <Caption className="mt-0.5 block text-muted-foreground">
                {[stage.at, stage.by].filter(Boolean).join(" · ")}
              </Caption>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Mark({ stage }: { stage: WorkflowStage }) {
  // The mark carries the state as a shape as well as a colour: a filled tick, a
  // cross, a dashed ring. Colour alone would not survive a mono printout, and a
  // delivery note is printed (F-02.2, L-12).
  const Icon =
    stage.state === "done"
      ? Check
      : stage.state === "blocked"
        ? X
        : stage.state === "skipped"
          ? Prohibit
          : null;

  return (
    <span
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-full border-2",
        DOT[stage.state],
      )}
    >
      {Icon ? <Icon className="size-3" weight="bold" aria-hidden /> : null}
      <span className="sr-only">{stage.state}</span>
    </span>
  );
}
