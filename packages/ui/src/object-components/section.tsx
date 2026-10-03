import { Children, useState, type ReactNode } from "react";
import { H2, Text } from "../typography";
import { Toolbar } from "../actions-inputs/toolbar";
import { cn } from "@ozwals/utils";
import { DisclosureToggle } from "./disclosure-toggle";

/**
 * One section of a record page (`C-Section`, `Y-02`).
 *
 * Its own card, and only one: a card inside a card inside a panel is the
 * "boxed three deep" look `F-05.3` exists to prevent, and it is what happens
 * when a section wraps content that already wrapped itself.
 *
 * `variant="plain"` goes one step further and drops the card altogether
 * (PRINSIP §3): the section is separated from its neighbours by space and by
 * its heading, not by a border. It is the default to reach for on a calm
 * record page; `card` stays for pages whose sections sit on a tinted
 * background or beside a rail that needs the edge.
 *
 * The `actions` slot is a content toolbar — actions on **this section**, not on
 * the record. Section-level actions in the page header is the most common way
 * `L-01` gets broken, because it always looks tidier there.
 */

export type SectionProps = {
  /** Anchor for section navigation. Must match the `C-SectionNav` entry. */
  id: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  /**
   * Rendered flush, without the body's padding — a table, a line-items grid.
   * On a card the content meets the card's edges under a rule; on `plain` it
   * simply starts under the heading.
   */
  flush?: boolean;
  /** `card` (default) or `plain` — no border, no surface, no inset. */
  variant?: "card" | "plain";
  /**
   * A short block between the heading and a `flush` body — the figure a
   * table is about ("On hand 42 pcs across 3 warehouses") — padded like the
   * heading so it does not have to bring its own inset.
   */
  lead?: ReactNode;
  /**
   * Under the body, separated by a rule: the totals of a lines table, a
   * "See all movements" link. Not for actions on the record (L-01).
   */
  footer?: ReactNode;
  /**
   * Puts the body behind "Show details / Hide details" (PRINSIP §2). Closed by
   * default; `collapsedSummary` is what shows in its place — one sentence, so
   * a closed section still says what is inside.
   */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Controlled open state, for a page that opens it from elsewhere. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  collapsedSummary?: ReactNode;
  /** Words on the disclosure switch; default "Show details" / "Hide details". */
  disclosureLabels?: { show: string; hide: string };
  /**
   * May be empty. A section with nothing in it — notes nobody wrote, a
   * collapsible block whose rows are all filtered away — renders its heading
   * and description only: no toggle that opens onto nothing, no padded
   * blank body.
   */
  children?: ReactNode;
  className?: string;
};

export function Section({
  id,
  title,
  description,
  actions,
  flush = false,
  variant = "card",
  lead,
  footer,
  collapsible = false,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  collapsedSummary,
  disclosureLabels,
  children,
  className,
}: SectionProps) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const open = !collapsible || (openProp ?? ownOpen);
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const plain = variant === "plain";
  const bodyId = `${id}-body`;
  const hasBody = Children.toArray(children).length > 0;
  const toggles = collapsible && hasBody;

  return (
    <section
      id={id}
      // Sections are scrolled to by the anchor bar, so they clear the sticky
      // header rather than landing underneath it.
      className={cn(
        "scroll-mt-32",
        !plain && "overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface",
        className,
      )}
      aria-labelledby={`${id}-title`}
      data-component="section"
      data-variant={variant}
    >
      <SectionHeading
        id={id}
        title={title}
        description={description}
        plain={plain}
        // On a plain section there is no band to hold a toolbar, so its
        // actions sit at the heading's right edge — still this section's,
        // still right-aligned (L-01).
        trailing={plain ? actions : null}
        toggle={
          toggles ? (
            <DisclosureToggle
              open={open}
              onOpenChange={setOpen}
              controls={bodyId}
              showLabel={disclosureLabels?.show}
              hideLabel={disclosureLabels?.hide}
              className="ml-0"
            />
          ) : null
        }
      />

      {!plain && actions && open ? <Toolbar variant="content">{actions}</Toolbar> : null}

      {toggles && !open && collapsedSummary ? (
        <div className={cn(!plain && "px-5 pb-5")}>
          <Text tone="muted">{collapsedSummary}</Text>
        </div>
      ) : null}

      {open && (hasBody || footer) ? (
        <SectionBody id={bodyId} plain={plain} flush={flush} lead={lead} footer={footer}>
          {children}
        </SectionBody>
      ) : null}
    </section>
  );
}

function SectionHeading({
  id,
  title,
  description,
  plain,
  trailing,
  toggle,
}: {
  id: string;
  title: string;
  description?: string;
  plain: boolean;
  trailing: ReactNode;
  toggle: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3",
        plain ? "pb-3" : "px-5 py-4",
      )}
    >
      <div className="min-w-0">
        <H2 id={`${id}-title`} className="text-base">
          {title}
        </H2>
        {description ? (
          <Text className="mt-0.5 text-sm text-muted-foreground">{description}</Text>
        ) : null}
      </div>
      {trailing || toggle ? (
        <div className="flex shrink-0 items-center gap-2">
          {trailing}
          {toggle}
        </div>
      ) : null}
    </div>
  );
}

function SectionBody({
  id,
  plain,
  flush,
  lead,
  footer,
  children,
}: {
  id: string;
  plain: boolean;
  flush: boolean;
  lead?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div id={id}>
      {lead ? <div className={cn(!plain && "px-5", "pb-4")}>{lead}</div> : null}
      <div
        className={cn(
          !flush && !plain && "px-5 pb-5",
          // A flush list inside a card meets the card's edges, so its rows
          // take the card's inset (1.25rem, the heading's) and their hover
          // wash runs edge to edge instead of bleeding past a padding that
          // is not there. `RecordList variant="flush"` reads these.
          flush &&
            !plain &&
            "border-t border-border [--record-list-bleed:0px] [--record-list-inset:1.25rem] [--record-list-radius:0px]",
        )}
      >
        {children}
      </div>
      {footer ? (
        <div className={cn("border-t border-border", plain ? "mt-4 pt-4" : "px-5 py-4")}>
          {footer}
        </div>
      ) : null}
    </div>
  );
}
