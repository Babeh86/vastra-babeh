import { useEffect, useState } from "react";
import { cn } from "@ozwals/utils";

/**
 * Moving between the sections of a record (`C-SectionNav`).
 *
 * Two shapes, and the choice is not cosmetic:
 *
 *   `anchor` — every section is on the page, and this scrolls to one. Use it
 *     when the reader's job involves comparing sections, which on a document is
 *     most of the time: the lines and the totals belong on one page.
 *   `tabs` — one section at a time. Use it when a section carries something
 *     heavy enough that rendering all of them is a cost, or when the topics are
 *     genuinely separate.
 *
 * The anchor variant tracks which section is on screen. It uses an observer
 * rather than scroll position because a short last section never reaches the
 * top of the viewport, and position-based tracking leaves it permanently
 * unhighlighted.
 */

export type NavSection = {
  id: string;
  label: string;
  /** A count worth showing beside the label — lines, attachments, comments. */
  count?: number;
};

export function SectionNav({
  sections,
  variant = "anchor",
  activeId,
  onSelect,
  sticky = false,
  className,
}: {
  sections: NavSection[];
  variant?: "anchor" | "tabs";
  /** Controlled for `tabs`; observed for `anchor`. */
  activeId?: string;
  onSelect?: (id: string) => void;
  /**
   * Pins the bar under the page's sticky header (`--detail-sticky-top`) on a
   * surface of its own, so sections scroll beneath it. Every record page
   * wanted this and each drew the same wrapper by hand.
   */
  sticky?: boolean;
  className?: string;
}) {
  const nav = (
    <SectionNavBar
      sections={sections}
      variant={variant}
      activeId={activeId}
      onSelect={onSelect}
      className={className}
    />
  );
  if (!sticky) return nav;
  return (
    <div
      className="sticky top-[var(--detail-sticky-top)] z-raised -mx-1 rounded-[var(--radius-card)] border border-border bg-surface px-1"
      data-slot="section-nav-sticky"
    >
      {nav}
    </div>
  );
}

function SectionNavBar({
  sections,
  variant,
  activeId,
  onSelect,
  className,
}: {
  sections: NavSection[];
  variant: "anchor" | "tabs";
  activeId?: string;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  const observed = useObservedSection(variant === "anchor" ? sections : []);
  const active = activeId ?? observed ?? sections[0]?.id;

  return (
    <nav
      className={cn("flex gap-1 overflow-x-auto", className)}
      aria-label="Sections"
      data-component="section-nav"
    >
      {sections.map((section) => {
        const current = section.id === active;
        const content = (
          <>
            {section.label}
            {section.count !== undefined ? (
              <span
                className={cn(
                  "ml-1.5 rounded-full px-1.5 text-mini numeric",
                  current ? "bg-pill-badge text-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {section.count}
              </span>
            ) : null}
          </>
        );

        const className = cn(
          "flex shrink-0 items-center whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors duration-fast",
          current
            ? "border-primary font-medium text-foreground"
            : "border-transparent text-muted-foreground hover:text-foreground",
        );

        if (variant === "tabs") {
          return (
            <button
              key={section.id}
              type="button"
              aria-current={current ? "true" : undefined}
              onClick={() => onSelect?.(section.id)}
              className={className}
            >
              {content}
            </button>
          );
        }

        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            aria-current={current ? "true" : undefined}
            className={className}
          >
            {content}
          </a>
        );
      })}
    </nav>
  );
}

/** Which section is on screen. Empty list disables the observer entirely. */
function useObservedSection(sections: NavSection[]) {
  const [active, setActive] = useState<string | null>(null);
  const ids = sections.map((section) => section.id).join(",");

  useEffect(() => {
    if (!ids) return;
    const elements = ids
      .split(",")
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      // The top band is under the sticky header, so a section counts as current
      // once it clears that rather than when it touches the viewport edge.
      { rootMargin: "-140px 0px -55% 0px" },
    );
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [ids]);

  return active;
}
