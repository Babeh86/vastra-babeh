import { useState, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { Text } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * A section that can be folded away (`C-Panel`).
 *
 * The distinction from `C-Section` is what happens to what is inside. A section
 * is always open because its content is part of the record; a panel folds
 * because its content is *supporting* — a long note, an audit trail, an
 * advanced group most readers never open.
 *
 * The rule that stops it being used as a filing cabinet: **nothing required to
 * complete the task may start collapsed.** A validation error inside a folded
 * panel is an error nobody can find, so a panel with a problem in it opens
 * itself and says so.
 */

export function Panel({
  title,
  description,
  /** Open on first render. Anything the reader must act on is `true`. */
  defaultOpen = false,
  /** Forces it open and marks it — for a panel holding a problem. */
  alert = false,
  aside,
  children,
  className,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  alert?: boolean;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  // A problem inside a folded panel is a problem nobody can find.
  const isOpen = alert || open;

  return (
    <section
      data-component="panel"
      data-state={isOpen ? "open" : "closed"}
      className={cn(
        "overflow-hidden rounded-[var(--radius-card)] border bg-surface",
        alert ? "border-danger/30" : "border-border",
        className,
      )}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          aria-expanded={isOpen}
          disabled={alert}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default"
        >
          <CaretDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-fast",
              !isOpen && "-rotate-90",
              alert && "opacity-0",
            )}
            aria-hidden
          />
          <span className="min-w-0">
            <Text className="text-sm font-medium">{title}</Text>
            {description ? (
              <Text className="truncate-safe text-sm text-muted-foreground">{description}</Text>
            ) : null}
          </span>
        </button>
        {aside}
      </div>

      {/* Unmounted rather than hidden: a collapsed panel that keeps its content
          in the document keeps it tab-reachable, and a form field nobody can
          see but everybody can tab into is worse than one that is gone. */}
      {isOpen ? <div className="border-t border-border px-4 py-4">{children}</div> : null}
    </section>
  );
}
