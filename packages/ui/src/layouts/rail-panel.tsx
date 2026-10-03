import type { ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";
import { Caption } from "../typography";

/**
 * One block in the right rail (`Y-01`).
 *
 * Deliberately quieter than `C-Section`: no heading of its own weight, no
 * toolbar, tighter padding. The rail is context, and context that competes with
 * the content for attention stops being context.
 *
 * A panel that holds two kinds of thing — the stages of a flow and the
 * documents on them, a journal's lines and its trail — separates them with
 * `RailSection`, not with a second panel: two cards that repeat each other's
 * frame are the card-in-a-card PRINSIP §3 rules out, one step removed.
 */
export function RailPanel({
  title,
  actions,
  onClose,
  closeLabel = "Close panel",
  children,
  className,
}: {
  title?: string;
  /**
   * A quiet control at the heading's right — "Edit", a "…" menu. Actions on
   * the record itself belong in the page header (L-01), not here.
   */
  actions?: ReactNode;
  /**
   * Makes the panel dismissible — a detail opened from a row that the reader
   * closes again. The close button sits at the heading's right edge.
   */
  onClose?: () => void;
  closeLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  const heading = title || actions || onClose;
  return (
    <section
      className={cn("rounded-[var(--radius-card)] border border-border bg-surface p-4", className)}
      data-component="rail-panel"
    >
      {heading ? (
        <div
          className="mb-3 flex min-h-5 items-start justify-between gap-2"
          data-slot="rail-heading"
        >
          {title ? (
            <Caption as="h2" className="block">
              {title}
            </Caption>
          ) : (
            <span />
          )}
          {actions || onClose ? (
            <div className="-mr-1.5 -mt-1.5 flex shrink-0 items-center gap-1">
              {actions}
              {onClose ? (
                <Button
                  type="button"
                  size="iconSm"
                  variant="ghost"
                  aria-label={closeLabel}
                  title={closeLabel}
                  onClick={onClose}
                >
                  <X />
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/**
 * A part of a `RailPanel`, set off from the one before by a rule and space.
 * The first section in a panel draws no rule — the panel's edge is its edge.
 * Content before the first section needs no wrapper.
 */
export function RailSection({
  title,
  children,
  className,
}: {
  /** A small heading, as quiet as the panel's own. */
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mt-4 border-t border-border pt-4",
        // The first part of a panel — straight after its heading, or its
        // first child — draws no rule: the panel's edge is its edge.
        "first:mt-0 first:border-t-0 first:pt-0",
        "[[data-slot=rail-heading]+&]:mt-0 [[data-slot=rail-heading]+&]:border-t-0 [[data-slot=rail-heading]+&]:pt-0",
        className,
      )}
      data-component="rail-section"
    >
      {title ? (
        <Caption as="h3" className="mb-3 block">
          {title}
        </Caption>
      ) : null}
      {children}
    </div>
  );
}
