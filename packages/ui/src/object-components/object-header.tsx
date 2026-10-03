import { useId, useState, type ReactNode } from "react";
import { StatusBadge } from "../display/status-badge";
import { Code } from "../cells/code";
import { RecordLink } from "../cells/record-link";
import { DisclosureToggle } from "./disclosure-toggle";
import type { StatusTone } from "../cells/status-tone";
import { Caption, H1, H2, Text, type TypographyTone } from "../typography";
import { cn } from "@ozwals/utils";

/**
 * Who this record is (`C-ObjectHeader`).
 *
 * The identity of a document is not its title — it is its **number**, and the
 * number is what someone reads out on the phone. So the code leads, in
 * monospace, and the title supports it. A revision is part of the identity too:
 * `QUO-2026-0148 Rev.1` and `QUO-2026-0148` are different documents with the
 * same number, and a header that shows only the number lets two people argue
 * about different pieces of paper.
 *
 * `code` is optional because the page frame often carries it already — pinned,
 * so it stays readable while someone scrolls two hundred lines. Printing it
 * twice is the version of this that looks thorough and reads as a mistake. When
 * it is omitted the revision travels with the title instead, where it is still
 * part of the identity rather than a stray number.
 *
 * Facets are the handful of figures worth carrying at the top — a total, a due
 * date, a customer. Five is the practical ceiling; past that they stop being
 * glanceable and belong in a section.
 *
 * On a calm record page (PRINSIP §2–3) the header is also where the record's
 * one figure and one sentence live: `headline` for the amount that matters,
 * `summary` for the status in words, `details` for everything else behind
 * "Show details". With `titleAs="none"` it steps back and lets the page
 * frame's title be the only large heading; with `titleAs="h2"` the record's
 * name stays large but the page frame keeps the one H1.
 *
 * Around the title: `kicker` is the small line above it ("Cycle count ·
 * CC-0014" over a warehouse name), `attributes` the quiet "·"-separated
 * facts under it (city · account owner, unit · tracking · category), and
 * `source` the document this one was made for ("for SO-2026-0091").
 */

export type HeaderFacet = {
  id: string;
  label: string;
  value: ReactNode;
  /** A figure worth more weight than the rest — usually the amount. */
  emphasis?: boolean;
  /**
   * Colours the value when it is the news — a due date already passed, a
   * credit limit exceeded. Always alongside words that say so (PRINSIP §4).
   */
  tone?: "danger" | "warning" | "success";
};

/**
 * The one figure a record is about — what is left to pay, the order total —
 * with its label above and one line of context below.
 */
export type HeaderHeadline = {
  /** Omit when the value says what it is on its own. */
  label?: string;
  /**
   * Usually `<Money size="display" />` or `<Qty size="display" />`. No
   * `align`: the header aligns the figure for its placement and breakpoint.
   */
  value: ReactNode;
  /** "of Rp 12.400.000 incl. VAT · due in 5 days". */
  caption?: ReactNode;
  /** `danger` when the caption is the news — "overdue by 12 days". */
  captionTone?: TypographyTone;
};

/** The document this record was made from or for — "for SO-2026-0091". */
export type HeaderSource = {
  /** The word before the number. Supplied, not translated here. Default "for". */
  label?: string;
  code: string;
  /** Omit when the reader may not open it; the number still shows. */
  to?: string;
};

const FACET_TONE = {
  danger: "text-danger-on-tint",
  warning: "text-warning-on-tint",
  success: "text-success-on-tint",
} as const;

export type ObjectHeaderProps = {
  /** Omit when the page frame already shows it. */
  code?: string;
  /** Shown only once one exists; a first issue carries no revision. */
  revision?: number;
  /**
   * How this product says "revision". Supplied rather than translated here:
   * the word belongs to a product's vocabulary, and the system does not carry
   * vocabulary (`F-15`).
   */
  revisionLabel?: string;
  title?: string;
  /**
   * `h1` (default) — the record's number or name is the page's heading.
   * `h2` — the name is still large, but the page frame (`PageShell`,
   * `PageLayout`) already holds the page's one H1: a report or a count
   * titled by its warehouse under a page titled "Cycle count".
   * `none` — the frame carries the name; the header leads with a quiet
   * identity line — number, revision, status — instead of a second title
   * (PRINSIP §3).
   */
  titleAs?: "h1" | "h2" | "none";
  /** A small line above the title — what kind of record, and its number. */
  kicker?: ReactNode;
  /**
   * Secondary identity, read as one quiet "·"-separated line under the title:
   * a partner's city and owner, a part's unit and category. Facts that say
   * *which* record; figures belong in `facets` or `headline`.
   */
  attributes?: ReactNode[];
  /** The source document, on the identity line. */
  source?: HeaderSource;
  status?: { label: string; tone: StatusTone };
  /** A technical state — draft, locked, archived — beside the business status. */
  marker?: ReactNode;
  headline?: HeaderHeadline;
  /**
   * `below` stacks the headline under the identity — a page about an amount
   * (an invoice, a quotation). `end` puts it at the header's far edge — a page
   * about a partner that also has a total (a purchase order). Either way the
   * figure's alignment is the header's to decide: start under its label below,
   * end at the edge on a wide screen and start again once it stacks on a
   * narrow one — callers do not pass `align`.
   */
  headlinePlacement?: "below" | "end";
  /**
   * The status as one human sentence ("Shipped 3 of 5 lines · 2 waiting for
   * stock"), read before any detail (PRINSIP §2).
   */
  summary?: ReactNode;
  /** `muted` for a sentence that is context, `danger` / `warning` for news. */
  summaryTone?: TypographyTone;
  facets?: HeaderFacet[];
  /**
   * The fields most people never need, behind "Show details" — usually a
   * `FieldGroup`. Closed by default.
   */
  details?: ReactNode;
  detailsLabels?: { show: string; hide: string };
  defaultDetailsOpen?: boolean;
  className?: string;
};

export function ObjectHeader({
  titleAs = "h1",
  headline,
  headlinePlacement = "below",
  summary,
  summaryTone,
  facets = [],
  details,
  detailsLabels,
  defaultDetailsOpen = false,
  className,
  ...identityProps
}: ObjectHeaderProps) {
  const Identity = titleAs === "none" ? IdentityLine : TitleBlock;
  const identity = (
    <Identity
      {...identityProps}
      revisionLabel={identityProps.revisionLabel ?? "Rev."}
      heading={titleAs === "h2" ? "h2" : "h1"}
    />
  );
  const headlineBlock = headline ? (
    <HeadlineBlock headline={headline} placement={headlinePlacement} />
  ) : null;

  return (
    <div className={cn("min-w-0", className)} data-component="object-header">
      <div
        className={cn(
          headline &&
            headlinePlacement === "end" &&
            "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8",
        )}
      >
        <div className="min-w-0 flex-1">
          {identity}
          {headlinePlacement === "below" ? headlineBlock : null}
          {summary ? (
            <Text
              as="div"
              tone={summaryTone}
              className={cn("text-sm", headline ? "mt-2" : "mt-1.5")}
            >
              {summary}
            </Text>
          ) : null}
          {facets.length > 0 ? <Facets facets={facets} /> : null}
        </div>
        {headlinePlacement === "end" ? headlineBlock : null}
      </div>

      {details ? (
        <HeaderDetails labels={detailsLabels} defaultOpen={defaultDetailsOpen}>
          {details}
        </HeaderDetails>
      ) : null}
    </div>
  );
}

type IdentityProps = {
  code?: string;
  revision?: number;
  revisionLabel: string;
  title?: string;
  kicker?: ReactNode;
  attributes?: ReactNode[];
  source?: HeaderSource;
  status?: { label: string; tone: StatusTone };
  marker?: ReactNode;
  heading: "h1" | "h2";
};

/** "for SO-2026-0091" — the document this one answers to. */
function SourceRef({ source }: { source: HeaderSource }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      {source.label ?? "for"}
      <RecordLink value={source.code} to={source.to} />
    </span>
  );
}

/** One quiet line of secondary identity, "·"-separated. */
function Attributes({ items }: { items?: ReactNode[] }) {
  const present = (items ?? []).filter(
    (item) => item !== null && item !== undefined && item !== false && item !== "",
  );
  if (present.length === 0) return null;
  return (
    <Text as="div" tone="muted" className="mt-0.5 min-w-0" data-slot="attributes">
      {present.map((item, index) => (
        <span key={index}>
          {index > 0 ? <span aria-hidden> · </span> : null}
          {item}
        </span>
      ))}
    </Text>
  );
}

function Kicker({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <Caption as="div" className="mb-0.5" data-slot="kicker">
      {children}
    </Caption>
  );
}

function revised(revision: number | undefined): revision is number {
  return revision !== undefined && revision > 0;
}

/** The full-size identity: the record's number (or name) as a large heading. */
function TitleBlock({
  code,
  revision,
  revisionLabel,
  title,
  kicker,
  attributes,
  source,
  status,
  marker,
  heading,
}: IdentityProps) {
  // An H2 set at the H1's size: the record's name is still what the eye
  // lands on, but the page's one H1 stays the frame's.
  const Heading = heading === "h2" ? H2 : H1;
  const size = heading === "h2" ? "text-2xl" : undefined;
  return (
    <>
      <Kicker>{kicker}</Kicker>
      <div className="flex flex-wrap items-center gap-2">
        {code ? (
          <Heading className={cn("min-w-0 truncate-safe font-mono", size)}>
            {revised(revision) ? `${code} ${revisionLabel}${revision}` : code}
          </Heading>
        ) : (
          <Heading className={cn("min-w-0 truncate-safe", size)}>{title}</Heading>
        )}
        {!code && revised(revision) ? (
          <RevisionChip label={revisionLabel} revision={revision} />
        ) : null}
        {status ? <StatusBadge label={status.label} tone={status.tone} /> : null}
        {marker}
        {source ? <SourceRef source={source} /> : null}
      </div>
      {code && title ? (
        <Text className="mt-0.5 truncate-safe text-muted-foreground">{title}</Text>
      ) : null}
      <Attributes items={attributes} />
    </>
  );
}

/** The quiet identity, for when the page frame already carries the name. */
function IdentityLine({
  code,
  revision,
  revisionLabel,
  title,
  kicker,
  attributes,
  source,
  status,
  marker,
}: IdentityProps) {
  return (
    <>
      <Kicker>{kicker}</Kicker>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {code ? (
          <Code value={revised(revision) ? `${code} ${revisionLabel}${revision}` : code} />
        ) : title ? (
          <span className="min-w-0 truncate-safe">{title}</span>
        ) : null}
        {!code && revised(revision) ? (
          <RevisionChip label={revisionLabel} revision={revision} />
        ) : null}
        {status ? <StatusBadge label={status.label} tone={status.tone} /> : null}
        {marker}
        {source ? <SourceRef source={source} /> : null}
      </div>
      <Attributes items={attributes} />
    </>
  );
}

function HeadlineBlock({
  headline,
  placement,
}: {
  headline: HeaderHeadline;
  placement: "below" | "end";
}) {
  return (
    <div
      className={cn(
        "min-w-0",
        // The header owns the figure's alignment: under its label when
        // stacked, at the edge only while there is an edge to align to.
        "[&_[data-cell]]:text-left",
        placement === "below" ? "mt-4" : "shrink-0 sm:text-right sm:[&_[data-cell]]:text-right",
      )}
      data-slot="headline"
    >
      {headline.label ? (
        <Caption as="p" className="block text-muted-foreground">
          {headline.label}
        </Caption>
      ) : null}
      <div className={headline.label ? "mt-0.5" : undefined}>{headline.value}</div>
      {headline.caption ? (
        <Text as="div" tone={headline.captionTone ?? "muted"} className="mt-0.5 text-sm">
          {headline.caption}
        </Text>
      ) : null}
    </div>
  );
}

function Facets({ facets }: { facets: HeaderFacet[] }) {
  return (
    <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
      {facets.map((facet) => (
        <div key={facet.id} className="min-w-0">
          <Caption as="dt" className="text-muted-foreground">
            {facet.label}
          </Caption>
          <dd
            className={cn(
              "mt-0.5 min-w-0 truncate-safe text-sm",
              // A figure in a facet reads under its label, not flush to a
              // column edge that is not there.
              "[&_[data-cell]]:text-left",
              facet.emphasis && "text-base font-semibold",
              facet.tone && FACET_TONE[facet.tone],
            )}
          >
            {facet.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function HeaderDetails({
  labels,
  defaultOpen,
  children,
}: {
  labels?: { show: string; hide: string };
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="mt-3">
      <DisclosureToggle
        open={open}
        onOpenChange={setOpen}
        controls={id}
        showLabel={labels?.show}
        hideLabel={labels?.hide}
      />
      {open ? (
        <div id={id} className="mt-3">
          {children}
        </div>
      ) : null}
    </div>
  );
}

function RevisionChip({ label, revision }: { label: string; revision: number }) {
  return (
    <span className="rounded-[var(--radius-sm)] bg-muted px-1.5 py-0.5 font-mono text-mini text-muted-foreground">
      {label}
      {revision}
    </span>
  );
}
