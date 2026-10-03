import type { ReactNode } from "react";
import { cn } from "@ozwals/utils";
import { PageShell, type PageShellTab } from "./page-shell";
import { PrimaryActionScope, Toolbar } from "../actions-inputs/toolbar";

/**
 * The frame a record page sits in (`Y-01`).
 *
 * It **wraps** `PageShell` rather than replacing it. Every feature page in the
 * product depends on `PageShell`'s props, and changing them is an "ask first"
 * change (spec §9) — so the new shape is composed from the old one, and
 * `PageShell` retires only once nothing uses it directly.
 *
 * It opens a `PrimaryActionScope`, so the one-emphasized-action budget is
 * counted per page rather than per toolbar — which is the only counting that
 * means anything.
 *
 * ## The rail
 *
 * With `aside`, the body is two columns above `lg`: content on the left, a
 * sticky rail on the right. The rail is not decoration. A record page read
 * full-width has no hierarchy — every block weighs the same as every other, and
 * a reader who meets the lifecycle or the totals halfway down a scroll has no
 * idea why they are there. The rail is the standing answer to *where is this
 * record, what is it worth, and what can I do about it*, held still while the
 * content scrolls past it.
 *
 * ## One set of workflow actions, two places
 *
 * `footerActions` is written once and rendered once — the same DOM node, moved
 * by CSS to wherever the reader will be when they act (`L-01.3`):
 *
 * - **Two columns** — a stack at the top of the rail, above the lifecycle that
 *   justifies it. On screen from the first paint, so acting does not require
 *   reaching the end of two hundred lines first.
 * - **One column** — a right-aligned sticky band at the foot of the viewport,
 *   because a stacked rail sits after the content and an action there would
 *   have to be scrolled to.
 *
 * It is one node rather than two visibility-toggled copies because the
 * emphasized-action budget counts claims, and a second copy is a second claim.
 * Source order is the same in both: forward path, alternative, negative
 * (`L-01.5`) — top to bottom in the rail, left to right in the band.
 *
 * `footerActions` may render nothing — a closed order has no workflow left.
 * Pass the actions as an element (`<OrderActions order={order} />`) and let
 * it return null: the band, and the room reserved for it at the foot of the
 * content, go away with it. No page has to call its actions as a function
 * to find out first.
 */

export function PageLayout({
  title,
  avatar,
  /** Actions on the object itself. Rendered in the header (`L-01`). */
  headerActions,
  /** Actions on the workflow — rail on wide, sticky footer on narrow (`L-01`). */
  footerActions,
  tabs,
  activeTab,
  onTabChange,
  /** Conditions that affect the whole page — blockers, warnings (`L-05`). */
  banner,
  /** The rail's context panels: lifecycle, totals, related records. */
  aside,
  children,
  className,
}: {
  title: string;
  avatar?: ReactNode;
  headerActions?: ReactNode;
  footerActions?: ReactNode;
  tabs?: PageShellTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  banner?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <PrimaryActionScope>
      <PageShell
        variant="detail"
        title={title}
        avatar={avatar}
        action={headerActions}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={onTabChange}
        showSearch={false}
        className={cn("group/page-layout", className)}
      >
        {banner ? <div className="mb-4 space-y-2">{banner}</div> : null}

        {/* Below `lg` the action band is fixed and overlays the end of the
            content, so the content reserves room for it. Above `lg` the band
            has become the top of the rail, and the padding goes with it. */}
        <div
          className={cn(
            "min-w-0",
            footerActions && (aside ? "pb-20 lg:pb-0" : "pb-20"),
            // Actions that rendered nothing leave no band — and no room for one.
            "group-has-[[data-component=action-band]:empty]/page-layout:pb-0",
            "group-has-[[data-component=action-band]_[data-slot=toolbar-actions]:empty]/page-layout:pb-0",
            aside
              ? "grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]"
              : "space-y-5",
          )}
        >
          {aside ? (
            <>
              {/* Content leads in source order: stacked on a narrow screen the
                  reader wants the record before its summary, and the actions
                  have left the rail for the band at the foot of the viewport. */}
              <div className="min-w-0 space-y-5">{children}</div>
              {/* `rail-column` pins the rail under the measured title band and
                  caps it to the viewport with its own scroll: four panels
                  against two hundred lines are taller than the screen, and a
                  rail taller than the screen rides the page scroll — the one
                  thing it exists not to do (`Y-03.4`). The action band sticks
                  to the top of that scroller, so the primary action stays put
                  however far the rail is scrolled. */}
              <aside className="rail-column space-y-4">
                {footerActions ? <ActionBand inRail>{footerActions}</ActionBand> : null}
                {aside}
              </aside>
            </>
          ) : (
            children
          )}
        </div>

        {footerActions && !aside ? <ActionBand>{footerActions}</ActionBand> : null}
      </PageShell>
    </PrimaryActionScope>
  );
}

/**
 * Workflow actions, in the one place the layout has put them.
 *
 * Without a rail this is `C-Toolbar`'s footer variant, unchanged. With a rail
 * the same node becomes a card at the top of the rail above `lg`, and falls
 * back to the fixed band below it — a layout switch, not a second render, so
 * the page still claims its one emphasized action exactly once.
 */
function ActionBand({ inRail = false, children }: { inRail?: boolean; children: ReactNode }) {
  if (!inRail) {
    return (
      <div
        className="fixed inset-x-0 bottom-0 z-sticky border-t border-border bg-surface has-[[data-slot=toolbar-actions]:empty]:hidden md:left-[var(--sidebar-width,0px)]"
        data-component="action-band"
      >
        <Toolbar variant="footer" className="border-t-0 shadow-none">
          {children}
        </Toolbar>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-sticky flex flex-wrap items-center justify-end gap-2",
        "border-t border-border bg-surface px-4 py-3 md:left-[var(--sidebar-width,0px)]",
        "lg:sticky lg:inset-x-auto lg:bottom-auto lg:top-0 lg:z-raised lg:flex-col lg:items-stretch lg:gap-2 lg:px-4 lg:py-4",
        "lg:rounded-[var(--radius-card)] lg:border lg:[&>*]:w-full",
        "empty:hidden",
      )}
      data-component="action-band"
    >
      {children}
    </div>
  );
}
