import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowsOut, X } from "@phosphor-icons/react";
import { Sheet, SheetContent, SheetTitle, Button, Text } from "@ozwals/ui";
import { cn } from "@ozwals/utils";

/**
 * A record glanced at without leaving the list.
 *
 * The rule that gives this component its shape: **peek and page render the
 * same composition**. Not a similar one — the same. A peek with its own
 * layout is a second implementation of the record, and second
 * implementations drift: the page gains a field, the peek does not, and for
 * a while nobody notices that two people looking at the same document see
 * different things.
 *
 * So this is a frame, not a view. It takes whatever the page renders and puts
 * it in a sheet, narrower. Anything the peek should *not* show is the page's
 * decision to make with a `compact` flag, not this component's.
 *
 * It is read-only on purpose: editing happens on the page, so there is one
 * place where a record can change.
 *
 * ## Docked
 *
 * `mode="docked"` puts the same frame **beside** the list instead of over it
 * — a journal read line after line, where covering the table would hide the
 * next row the reader is about to open. It is an `aside` in the page's flow,
 * rail-wide and sticky on a wide screen, stacked under the list on a narrow
 * one; place it after the list in a row (`flex flex-col lg:flex-row`). It
 * renders nothing while closed, so the list takes the full width back.
 * The list marks the open row with `selectedRowId` (L-07).
 */

type SidePeekProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The record's identity — also the panel's accessible name. */
  title: string;
  /**
   * A second line under the title — the document number under a
   * description, a status sentence.
   */
  subtitle?: ReactNode;
  /**
   * Where the full record lives. Offered whenever it exists: a peek is a
   * preview, not a destination. A docked peek over records with no page of
   * their own (journal entries) omits it.
   */
  to?: string;
  openLabel?: string;
  /** `docked` — beside the list, in the page's flow. Default `overlay`. */
  mode?: "overlay" | "docked";
  /**
   * `wide` for a record whose body is a table of figures — five amount
   * columns fit without an amount breaking across lines. The default suits a
   * record read as fields.
   */
  size?: "default" | "wide";
  closeLabel?: string;
  children: ReactNode;
  className?: string;
};

export function SidePeek(props: SidePeekProps) {
  if (props.mode === "docked") return <DockedPeek {...props} />;
  return <OverlayPeek {...props} />;
}

function OpenLink({ to, label }: { to?: string; label?: string }) {
  if (!to || !label) return null;
  return (
    <Button asChild variant="outline" size="sm" className="shrink-0">
      <Link to={to}>
        <ArrowsOut />
        {label}
      </Link>
    </Button>
  );
}

function OverlayPeek({
  open,
  onOpenChange,
  title,
  subtitle,
  to,
  openLabel,
  size = "default",
  children,
  className,
}: SidePeekProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          "flex w-full flex-col",
          size === "wide"
            ? "max-w-[var(--width-peek-wide)] sm:w-[var(--width-peek-wide)]"
            : "max-w-lg sm:w-[var(--width-peek)]",
          className,
        )}
        data-component="side-peek"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 pr-12">
          <div className="min-w-0">
            <SheetTitle className="min-w-0 truncate-safe font-mono text-base">{title}</SheetTitle>
            {subtitle ? (
              <Text as="div" tone="muted">
                {subtitle}
              </Text>
            ) : null}
          </div>
          <OpenLink to={to} label={openLabel} />
        </div>

        {/* The body scrolls, the header does not: the identity stays readable
            while the reader moves through the record. */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="space-y-5">{children}</div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DockedPeek({
  open,
  onOpenChange,
  title,
  subtitle,
  to,
  openLabel,
  size = "default",
  closeLabel = "Close panel",
  children,
  className,
}: SidePeekProps) {
  if (!open) return null;
  return (
    <aside
      aria-label={title}
      className={cn(
        // Rail-wide, a step wider on a wide screen: two amount columns in the
        // billions beside an account code do not fit 24rem.
        "w-full shrink-0 lg:sticky lg:top-16 lg:self-start",
        size === "wide" ? "lg:w-md xl:w-lg" : "lg:w-96 xl:w-md",
        className,
      )}
      data-component="side-peek"
      data-mode="docked"
    >
      <div className="flex flex-col rounded-[var(--radius-card)] border border-border bg-surface lg:max-h-[calc(100vh-5rem)]">
        <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <Text as="h2" weight="medium" lines={2}>
              {title}
            </Text>
            {subtitle ? (
              <Text as="div" tone="muted">
                {subtitle}
              </Text>
            ) : null}
          </div>
          <div className="-mr-1.5 flex shrink-0 items-center gap-1">
            <OpenLink to={to} label={openLabel} />
            <Button
              type="button"
              size="iconSm"
              variant="ghost"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={() => onOpenChange(false)}
            >
              <X />
            </Button>
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">{children}</div>
      </div>
    </aside>
  );
}
