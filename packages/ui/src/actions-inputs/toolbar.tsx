/// <reference types="vite/client" />
import { createContext, useContext, useEffect, useId, type ReactNode } from "react";
import { cn } from "@ozwals/utils";

/**
 * Where actions live, and what they are allowed to look like (L-01).
 *
 * Three toolbars, and the difference between them is what the action acts on:
 *
 *   header  — the object this page is about. Edit, Delete, Duplicate, Print.
 *   footer  — the workflow. Save, Submit, Approve, Reject, Cancel.
 *   content — one section. Add line, Export, table settings.
 *
 * The rule people break is putting `Save` in the header "so it is always
 * visible". It is not more visible there; it is somewhere nobody looks by the
 * time they have finished reading, which is what the sticky footer is for.
 *
 * Navigation goes left, actions go right. Always, in every toolbar — so a
 * reader can find the action by scanning one edge instead of the whole band.
 */

type ToolbarVariant = "header" | "footer" | "content";

const VARIANT_CLASS: Record<ToolbarVariant, string> = {
  header: "border-b border-border bg-surface px-5 py-3",
  footer: "sticky bottom-0 z-sticky border-t border-border bg-surface px-5 py-3 shadow-raised",
  content: "border-b border-border bg-surface-muted/40 px-3 py-2",
};

export function Toolbar({
  variant,
  lead,
  children,
  className,
}: {
  variant: ToolbarVariant;
  /** The left side: a title, breadcrumbs, a selection count. Never an action. */
  lead?: ReactNode;
  /** Actions, in the order L-01 prescribes for this toolbar. */
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", VARIANT_CLASS[variant], className)}
      data-toolbar={variant}
    >
      {lead ? <div className="mr-auto min-w-0">{lead}</div> : null}
      <div
        className={cn("flex flex-wrap items-center gap-2", !lead && "ml-auto")}
        data-slot="toolbar-actions"
      >
        {children}
      </div>
    </div>
  );
}

/* ── One primary action per page ──────────────────────────────────────────── */

type PrimaryRegistry = {
  claim: (id: string, label: string) => void;
  release: (id: string) => void;
};

const PrimaryActionContext = createContext<PrimaryRegistry | null>(null);

/**
 * Emphasis is a budget, not a style: two emphasized buttons on a page mean
 * neither is emphasized. The rule is one per page counting header and footer
 * together (L-01.3), and it is the kind of rule that decays quietly — each
 * addition looks reasonable on its own.
 *
 * So the page counts them. In dev mode a second claim throws, which is loud
 * and immediate; otherwise it is left alone, because a shouting console is
 * not worth a broken screen.
 */
export function PrimaryActionScope({ children }: { children: ReactNode }) {
  const claims = new Map<string, string>();

  const registry: PrimaryRegistry = {
    claim(id, label) {
      claims.set(id, label);
      if (import.meta.env.DEV && claims.size > 1) {
        throw new Error(
          `Two primary actions on one page: ${[...claims.values()].join(" and ")}. ` +
            "Exactly one action may be emphasized, counting header and footer together — " +
            "see the design system's action-placement law.",
        );
      }
    },
    release(id) {
      claims.delete(id);
    },
  };

  return <PrimaryActionContext.Provider value={registry}>{children}</PrimaryActionContext.Provider>;
}

/**
 * Marks the button it wraps as the page's one emphasized action.
 *
 * Outside a `PrimaryActionScope` it does nothing, so a component rendered in
 * isolation — a test, the design module — is not required to build a page
 * around it.
 */
export function PrimaryAction({ label, children }: { label: string; children: ReactNode }) {
  const registry = useContext(PrimaryActionContext);
  const id = useId();

  useEffect(() => {
    if (!registry) return;
    registry.claim(id, label);
    return () => registry.release(id);
  }, [registry, id, label]);

  return <>{children}</>;
}
