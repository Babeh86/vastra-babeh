import { useState, type ReactNode } from "react";
import type { Icon } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";

export type SettingsWorkspaceSection = {
  id: string;
  label: string;
  icon: Icon;
  /** What this section is for, in business terms — shown above its content. */
  description?: string;
  /** Rendered only when the section is the active one. */
  content: ReactNode;
};

/**
 * A settings area: a rail of sections on the left, the active one on the
 * right. Below `lg` the rail becomes a horizontal strip. It owns nothing but
 * the selection, so a section can be a read-only summary, a form, or a full
 * table.
 */
export function SettingsWorkspace({
  sections,
  activeId,
  onActiveChange,
}: {
  sections: SettingsWorkspaceSection[];
  activeId?: string;
  onActiveChange?: (id: string) => void;
}) {
  const [internalId, setInternalId] = useState(sections[0]?.id ?? "");
  const currentId = activeId ?? internalId;
  const active = sections.find((section) => section.id === currentId) ?? sections[0];

  const select = (id: string) => {
    setInternalId(id);
    onActiveChange?.(id);
  };

  if (!active) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
      <nav
        aria-label={active.label}
        className={cn(
          "flex min-w-0 gap-0.5 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface p-2 lg:flex-col lg:overflow-visible",
        )}
      >
        {sections.map((section) => {
          const selected = section.id === active.id;
          const SectionIcon = section.icon;
          return (
            <button
              key={section.id}
              type="button"
              aria-current={selected ? "page" : undefined}
              onClick={() => select(section.id)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-[var(--radius-button)] px-3 py-2.5 text-left text-sm outline-none transition-colors lg:w-full lg:shrink",
                selected
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground hover:bg-interactive-hover hover:text-foreground",
              )}
            >
              <SectionIcon className="size-4 shrink-0" />
              <span className="truncate">{section.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="min-w-0 space-y-4">
        {active.description ? (
          <p className="rounded-[var(--radius-card)] border border-border bg-surface-muted px-4 py-3 text-xs leading-5 text-muted-foreground">
            {active.description}
          </p>
        ) : null}
        {active.content}
      </div>
    </div>
  );
}
