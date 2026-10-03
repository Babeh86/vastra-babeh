import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle, Clock, PaperPlaneTilt, Prohibit, User } from "@phosphor-icons/react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../dialog";
import { Button } from "../button";
import { Text, Caption } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * A decision someone has to make, and the chain it belongs to
 * (`C-ApprovalPanel`).
 *
 * Approval is the one place in an ERP where a screen is addressed to a
 * *person*. Everywhere else the reader is looking at a record; here the record
 * is looking back and asking for an answer. So the panel is built around one
 * question — **is this waiting on me?** — and that question is answered before
 * anything else on the panel is read.
 *
 * Three things it gets right that a pair of buttons does not:
 *
 * - **"Waiting on you" is visually distinct**, not a subtitle. Someone with
 *   forty documents open has to be able to tell at a glance which ones are
 *   theirs to move.
 * - **The chain is visible, including who is after you.** An approver who
 *   cannot see that two more people follow will assume their yes ships the
 *   thing.
 * - **A rejection takes a reason and an approval does not.** "No" without a
 *   reason is a document that comes straight back, and the person who has to
 *   act on it is the person who wrote it.
 *
 * The decision itself is the product's: this raises `onDecide` and shows
 * whatever the product then does with it.
 */

/**
 * `requested` is the first link of the chain, and it is not a decision: the
 * person who asked. Showing them as "Approved" (the only way to put them on
 * the chain before) claimed a decision nobody made.
 */
export type ApprovalStepState = "requested" | "approved" | "rejected" | "pending" | "waiting";

export type ApprovalStep = {
  id: string;
  /** Who decides — a person, or a role when it is not yet assigned. */
  name: string;
  role?: string;
  state: ApprovalStepState;
  /** When they decided, already formatted (`F-13` — the page owns the locale). */
  at?: string;
  /** What they said. A rejection always has one. */
  comment?: string;
};

export function ApprovalPanel({
  title,
  request,
  steps,
  /** True when the reader is the one being asked. Everything hinges on this. */
  waitingOnYou = false,
  onDecide,
  disabledReason,
  labels,
  className,
}: {
  title: string;
  /** What is being asked, in one sentence (`F-14`). */
  request: ReactNode;
  steps: ApprovalStep[];
  waitingOnYou?: boolean;
  onDecide?: (decision: "approved" | "rejected", reason: string) => void;
  /** Why the reader cannot decide, when they cannot (`D-08`). */
  disabledReason?: string;
  labels?: Partial<Record<ApprovalLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  // `autoFocus` trips the a11y lint rule (it can yank focus from a user who
  // didn't ask for it); focusing imperatively on open, only inside this
  // dialog, gets the same "cursor is ready to type" UX without that risk.
  useEffect(() => {
    if (rejecting) reasonRef.current?.focus();
  }, [rejecting]);

  return (
    <section
      data-component="approval-panel"
      data-waiting={waitingOnYou || undefined}
      className={cn(
        "rounded-[var(--radius-card)] border bg-surface p-4",
        // The distinction is the point of the component. A document waiting on
        // you does not look like one waiting on somebody else.
        waitingOnYou ? "border-primary/40 bg-primary/6" : "border-border",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Caption as="h2" className="block text-muted-foreground">
            {title}
          </Caption>
          <Text className="mt-1 text-sm">{request}</Text>
        </div>
        {waitingOnYou ? (
          <span className="shrink-0 rounded-[var(--radius-badge)] bg-primary px-2 py-0.5 text-mini font-medium text-primary-foreground">
            {text.waitingOnYou}
          </span>
        ) : null}
      </div>

      <ol className="mt-4 space-y-3">
        {steps.map((step) => (
          <li key={step.id} className="flex gap-2.5" data-step={step.id} data-state={step.state}>
            <StepIcon state={step.state} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Text className="text-sm font-medium">{step.name}</Text>
                {step.role ? (
                  <span className="text-xs text-muted-foreground">{step.role}</span>
                ) : null}
                {step.at ? (
                  <span className="ml-auto text-xs text-muted-foreground">{step.at}</span>
                ) : null}
              </div>
              <span className="text-xs text-muted-foreground">{text[step.state]}</span>
              {step.comment ? (
                <p className="mt-1 rounded-[var(--radius-input)] bg-surface-muted px-2 py-1 text-xs">
                  {step.comment}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {waitingOnYou && onDecide ? (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {/* Never emphasized, and it comes after the forward path rather than
              sitting under the reader's thumb (`L-01.5`, `L-01.8`). */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={Boolean(disabledReason)}
            onClick={() => {
              setReason("");
              setRejecting(true);
            }}
          >
            {text.reject}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={Boolean(disabledReason)}
            onClick={() => onDecide("approved", "")}
          >
            {text.approve}
          </Button>
          {disabledReason ? (
            <p className="w-full text-right text-xs text-muted-foreground">{disabledReason}</p>
          ) : null}
        </div>
      ) : null}

      <Dialog open={rejecting} onOpenChange={setRejecting}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{text.rejectTitle}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <label htmlFor="approval-reason" className="mb-1.5 block text-sm">
              {text.reasonLabel}
            </label>
            <textarea
              id="approval-reason"
              ref={reasonRef}
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={text.reasonPlaceholder}
              className="w-full rounded-[var(--radius-input)] border border-border bg-surface px-3 py-2 text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">{text.reasonHint}</p>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setRejecting(false)}>
              {text.cancel}
            </Button>
            <Button
              type="button"
              size="sm"
              // A rejection without a reason is a document that comes straight
              // back to the person who wrote it, with nothing to act on.
              disabled={reason.trim().length === 0}
              onClick={() => {
                onDecide?.("rejected", reason.trim());
                setRejecting(false);
              }}
            >
              {text.confirmReject}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function StepIcon({ state }: { state: ApprovalStepState }) {
  const shared = "mt-0.5 size-4 shrink-0";
  if (state === "approved")
    return <CheckCircle weight="fill" className={cn(shared, "text-success-on-tint")} />;
  if (state === "rejected")
    return <Prohibit weight="fill" className={cn(shared, "text-danger-on-tint")} />;
  if (state === "waiting") return <Clock weight="fill" className={cn(shared, "text-primary")} />;
  if (state === "requested")
    return <PaperPlaneTilt className={cn(shared, "text-muted-foreground")} />;
  return <User className={cn(shared, "text-muted-foreground")} />;
}

type ApprovalLabel =
  | "approve"
  | "approved"
  | "cancel"
  | "confirmReject"
  | "pending"
  | "reasonHint"
  | "reasonLabel"
  | "reasonPlaceholder"
  | "reject"
  | "rejectTitle"
  | "rejected"
  | "requested"
  | "waiting"
  | "waitingOnYou";

const DEFAULT_LABELS: Record<ApprovalLabel, string> = {
  approve: "Approve",
  approved: "Approved",
  cancel: "Cancel",
  confirmReject: "Reject",
  pending: "Not yet reached",
  reasonHint: "The person who wrote this has to act on what you say here.",
  reasonLabel: "Why is this being rejected?",
  reasonPlaceholder: "e.g. the discount exceeds what this customer's margin supports",
  reject: "Reject",
  rejectTitle: "Reject this request",
  rejected: "Rejected",
  requested: "Requested",
  waiting: "Waiting for a decision",
  waitingOnYou: "Waiting on you",
};
