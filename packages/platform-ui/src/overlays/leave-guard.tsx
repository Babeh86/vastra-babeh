import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Text,
} from "@ozwals/ui";

type LeaveGuardLabel = "body" | "discard" | "keepEditing" | "saveDraft" | "title";

const DEFAULT_LABELS: Record<LeaveGuardLabel, string> = {
  body: "You have {changes} that have not been saved.",
  discard: "Discard changes",
  keepEditing: "Keep editing",
  saveDraft: "Save as draft",
  title: "Leave without saving?",
};

/**
 * The confirmation dialog paired with `useLeaveGuard` — see that hook for how
 * navigation is actually held.
 *
 * Three ways out, in order: keep editing (the forward path — nothing
 * happens), save as draft where the flow supports it, discard. Discard is
 * last and never emphasized.
 */
export function LeaveGuard({
  open,
  changes,
  onKeepEditing,
  onDiscard,
  onSaveDraft,
  labels,
}: {
  open: boolean;
  /** What would be lost, in the reader's words: "4 changed fields, 2 lines". */
  changes: string;
  onKeepEditing: () => void;
  onDiscard: () => void;
  /** Offered only where the flow supports drafts. */
  onSaveDraft?: () => void;
  labels?: Partial<Record<LeaveGuardLabel, string>>;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onKeepEditing())}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{text.title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Text className="text-sm text-muted-foreground">
            {text.body.replace("{changes}", changes)}
          </Text>
        </DialogBody>
        <DialogFooter>
          {/* Discard is last and never emphasized. */}
          <Button type="button" variant="ghost" size="sm" onClick={onDiscard}>
            {text.discard}
          </Button>
          {onSaveDraft ? (
            <Button type="button" variant="outline" size="sm" onClick={onSaveDraft}>
              {text.saveDraft}
            </Button>
          ) : null}
          <Button type="button" size="sm" onClick={onKeepEditing}>
            {text.keepEditing}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
