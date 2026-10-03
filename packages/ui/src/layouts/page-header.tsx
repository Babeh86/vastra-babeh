import { forwardRef, type ReactNode } from "react";
import { cn } from "@ozwals/utils";
import { H1 } from "../typography";

/**
 * The page's title band: the name of the page and its actions, nothing else.
 *
 * There is no description. The breadcrumb above already says where you are, so
 * a sentence under every title restated it and cost a band of vertical space on
 * every screen — space a data page spends better on rows.
 *
 * Wrapped in `forwardRef` rather than taking `ref` as a plain prop: the
 * reference implementation targets React 19, where `ref` can be destructured
 * like any other prop on a function component, but this monorepo is on React
 * 18.3, where an un-forwarded `ref` is silently dropped — which would break
 * `PageShell`'s measurement of this element.
 */
export const PageHeader = forwardRef<
  HTMLDivElement,
  {
    title: string;
    actions?: ReactNode;
    className?: string;
  }
>(function PageHeader({ title, actions, className }, ref) {
  return (
    <div
      ref={ref}
      className={cn(
        // Opaque, not translucent: at 95% with a blur the KPI cards ghost
        // through as they scroll under, and a half-visible card reads as a
        // rendering fault rather than as content passing behind the title.
        //
        // Padding is set against the action button, which is the tallest thing
        // in the band: even space above and below it, so the title reads as a
        // toolbar rather than a heading with a gap under it.
        "sticky top-14 z-sticky -mx-4 bg-surface-muted px-4 py-3 sm:-mx-5 sm:px-5 md:-mx-6 md:px-6 lg:-mx-6 lg:px-6",
        className,
      )}
    >
      <div className="flex min-h-8 min-w-0 flex-wrap items-center justify-between gap-3">
        <H1 className="truncate-safe">{title}</H1>
        {actions ? (
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
});
