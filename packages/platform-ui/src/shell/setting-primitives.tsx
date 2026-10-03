import type { ReactNode } from "react";
import { cn } from "@ozwals/utils";

// Generic layout primitives for any settings-shaped surface — used by both a
// Preferences page and the shell's own Customization panel.

/** A row that carries a control, laid out label-left / control-right. */
export function SettingRow({
  label,
  description,
  wide = false,
  children,
}: {
  label: string;
  description?: string;
  /** For a control that will not fit the standard column — a row of chips. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{label}</div>
        {description ? (
          <div className="mt-0.5 text-xs leading-5 text-muted-foreground">{description}</div>
        ) : null}
      </div>
      <div className={cn("shrink-0", wide ? "sm:w-80" : "sm:w-56")}>{children}</div>
    </div>
  );
}

export function SettingGroup({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  /** Small note or button pinned to the right of the heading. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {aside ? <div className="shrink-0 pt-0.5">{aside}</div> : null}
      </header>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

/** A card of read-only detail. */
export function DetailCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description ? (
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export type DataRow = {
  label: string;
  value?: ReactNode;
  /** The row that identifies the record — rendered bolder than its neighbours. */
  important?: boolean;
  /** Codes, ids, and numbering patterns read better monospaced. */
  mono?: boolean;
};

/** Label-left, value-right description list. An empty value reads as an em dash, never a blank. */
export function DataRows({ items }: { items: DataRow[] }) {
  return (
    <dl className="divide-y divide-border/60">
      {items.map((item) => (
        <div
          key={item.label}
          className="grid min-w-0 gap-1 py-3.5 first:pt-0 last:pb-0 sm:grid-cols-[minmax(11rem,30%)_1fr] sm:gap-6"
        >
          <dt className="text-sm font-medium text-muted-foreground">{item.label}</dt>
          <dd
            className={cn(
              "min-w-0 break-words text-sm text-foreground",
              item.important && "font-semibold",
              item.mono && "font-mono",
            )}
          >
            {item.value === "" || item.value === null || item.value === undefined
              ? "—"
              : item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
