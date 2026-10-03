import type { ReactNode } from "react";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { Button } from "@ozwals/ui";
import { DetailModal } from "./detail-modal";

export type CustomizationModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  /** The setting controls — a `LookControls`-equivalent supplied by the caller. */
  controls: ReactNode;
  /** A live preview of the controls' current values, shown beside them. */
  preview?: ReactNode;
  previewLabel?: string;
  previewNote?: string;
  onReset?: () => void;
  resetLabel?: string;
  doneLabel?: string;
};

/**
 * The look, as a pop-up with a live preview.
 *
 * This is the *quick* surface — reachable from the top bar and the account
 * menu on any screen — so it applies changes immediately and confirms with
 * the preview beside it, rather than collecting them into a page-level Save.
 *
 * Store-free: `controls` and `preview` are whatever the caller renders, and
 * `open`/`onOpenChange`/`onReset` are callbacks instead of store actions. See
 * `packages/platform-ui/src/shell/customization-panel.tsx` for this
 * monorepo's own sidebar-style/density variant of the same idea, built
 * directly on `Dialog` with its own `ShellUiProvider` state.
 */
export function CustomizationModal({
  open,
  onOpenChange,
  title = "Customize appearance",
  description = "Changes apply to how the workspace looks for you.",
  controls,
  preview,
  previewLabel = "Preview",
  previewNote,
  onReset,
  resetLabel = "Reset",
  doneLabel = "Done",
}: CustomizationModalProps) {
  return (
    <DetailModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center gap-2">
          {onReset ? (
            <Button variant="ghost" size="sm" onClick={onReset}>
              <ArrowCounterClockwise />
              {resetLabel}
            </Button>
          ) : null}
          <Button size="sm" className="ml-auto" onClick={() => onOpenChange(false)}>
            {doneLabel}
          </Button>
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">{controls}</div>

        {preview ? (
          <aside className="min-w-0 lg:sticky lg:top-0 lg:self-start">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {previewLabel}
            </h3>
            {preview}
            {previewNote ? (
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{previewNote}</p>
            ) : null}
          </aside>
        ) : null}
      </div>
    </DetailModal>
  );
}
