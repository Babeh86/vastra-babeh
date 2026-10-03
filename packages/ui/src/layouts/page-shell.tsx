import { isValidElement, type ReactNode, useRef, useState } from "react";
import { MagnifyingGlass, type Icon } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { PageHeader } from "./page-header";
import { useListStickyOffsets } from "./use-list-sticky-offsets";
import { useDetailStickyOffset } from "./use-detail-sticky-offset";
import { H1 } from "../typography";
import { Input } from "../input";

export type PageShellStatCard = {
  label: string;
  /**
   * A count or a statement as a string; an amount as `<Money align="start" />`
   * so money keeps its one formatter.
   */
  value: ReactNode;
  icon?: Icon;
  tone?: "neutral" | "info" | "success" | "warning" | "danger";
  /**
   * Focuses the table on exactly the rows this card counts.
   *
   * A KPI that states a number and then leaves you to reconstruct the filter
   * yourself is a dead end — the whole point of "7 parts on long lead" is the
   * seven parts. Every card should answer the click.
   */
  onClick?: () => void;
  /** True when the table is already focused on this card's rows. */
  active?: boolean;
};

export type PageShellTab = {
  /** Stable identifier — compare against this, never against the label. */
  id: string;
  label: string;
  count?: number;
};

const statToneStyles = {
  neutral: {
    card: "border-border bg-surface",
    icon: "bg-secondary text-secondary-foreground",
  },
  info: {
    card: "border-info/20 bg-info/5",
    icon: "bg-info/14 text-info",
  },
  success: {
    card: "border-success/20 bg-success/5",
    icon: "bg-success/14 text-success",
  },
  warning: {
    card: "border-warning/25 bg-warning/5",
    icon: "bg-warning/18 text-warning-foreground",
  },
  danger: {
    card: "border-danger/20 bg-danger/5",
    icon: "bg-danger/14 text-danger",
  },
} as const;

/**
 * `cards` is either descriptors — a list page's filter cards, drawn here — or
 * the cards themselves: `StatCard`s that are doors to other pages (`to`),
 * sized for an overview. Either way they sit in the same grid, in the same
 * place, under the same `cardsScope`.
 */
export type PageShellCards = PageShellStatCard[] | ReactNode;

function isDescriptorList(cards: PageShellCards): cards is PageShellStatCard[] {
  return (
    Array.isArray(cards) &&
    cards.length > 0 &&
    cards.every((card) => !isValidElement(card) && typeof card === "object" && card !== null)
  );
}

function hasCards(cards: PageShellCards | undefined): boolean {
  if (cards === null || cards === undefined || cards === false) return false;
  return !Array.isArray(cards) || cards.length > 0;
}

/**
 * The KPI row, with what its figures cover stated above it. Shared so both
 * frames measure and tone the cards identically.
 */
function CardsRow({ cards, scope }: { cards: PageShellCards; scope?: ReactNode }) {
  return (
    <div className="space-y-2">
      {scope ? (
        <p className="text-xs leading-5 text-muted-foreground" data-slot="cards-scope">
          {scope}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isDescriptorList(cards) ? <StatCards cards={cards} /> : cards}
      </div>
    </div>
  );
}

/** Descriptor cards — a list page's filters over its own table. */
function StatCards({ cards }: { cards: PageShellStatCard[] }) {
  return (
    <>
      {cards.map((card) => {
        const tone = statToneStyles[card.tone ?? "neutral"];
        const Icon = card.icon;
        const clickable = Boolean(card.onClick);

        const body = (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 text-sm text-muted-foreground">{card.label}</div>
              {Icon ? (
                <div
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-[var(--radius-button)]",
                    tone.icon,
                  )}
                >
                  <Icon className="size-4" />
                </div>
              ) : null}
            </div>
            <div className="mt-1.5 text-2xl font-semibold numeric text-foreground [&_[data-cell]]:text-left">
              {card.value}
            </div>
          </>
        );

        const shell = cn(
          "min-w-0 rounded-[var(--radius-card)] border p-4 text-left transition-colors",
          tone.card,
        );

        if (!clickable) {
          return (
            <div key={card.label} className={shell}>
              {body}
            </div>
          );
        }

        return (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            aria-pressed={card.active}
            className={cn(
              shell,
              "outline-none hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring/50",
              card.active && "border-primary ring-1 ring-primary/25",
            )}
          >
            {body}
          </button>
        );
      })}
    </>
  );
}

/**
 * The page's tab strip, in the two styles the app uses.
 *
 * `pill` reads as a control — it sits in a list page's toolbar band beside
 * filters and search, and has to look like it belongs there. `underline` reads
 * as navigation: it lives at the foot of a record's identity card, where the
 * tabs are sections of one thing rather than filters over many.
 */
function PageTabs({
  tabs,
  activeTab,
  onTabChange,
  style,
}: {
  tabs: PageShellTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  style: "pill" | "underline";
}) {
  const underline = style === "underline";

  return (
    <div className="max-w-full overflow-x-auto">
      <div
        className={cn(
          "inline-flex min-w-max items-center",
          underline ? "gap-5" : "gap-1 rounded-[var(--radius-button)] bg-surface-muted p-1",
        )}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange?.(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/25",
                underline
                  ? [
                      "-mb-px border-b-2 border-transparent px-0.5 pb-2.5 pt-2 text-sm text-muted-foreground hover:text-foreground",
                      isActive && "border-primary text-foreground",
                    ]
                  : [
                      "h-8 rounded-[calc(var(--radius-button)-2px)] px-3 text-xs text-muted-foreground hover:bg-interactive-hover hover:text-primary",
                      isActive &&
                        "bg-primary text-primary-foreground shadow-raised-strong hover:text-primary-foreground",
                    ],
              )}
            >
              {tab.label}
              {typeof tab.count === "number" ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-micro numeric",
                    underline
                      ? "bg-muted text-muted-foreground"
                      : isActive
                        ? // Grey, and deliberately not tied to the brand pair.
                          // A translucent wash of the pill's own foreground is
                          // just a lighter shade of the pill, so the count sank
                          // into it; solid white is the loudest thing available
                          // and punches a hole through. A neutral chip reads on
                          // any brand colour and in both themes.
                          "bg-pill-badge text-foreground"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type PageShellProps = {
  /**
   * Which page archetype this is.
   *
   * `list` — a table of many things: sticky header, KPI cards, a toolbar band
   * of tabs/filters/search, and the body wrapped in one card with the table.
   *
   * `detail` — one thing with sections: identity and underline tabs share a
   * single header card, and the body is left free on the page background so
   * each section can be its own card. Filters and `tableSettings` belong to a
   * list and are ignored here; search is *not* — a detail page that searches
   * gets the same field in the same place.
   */
  variant?: "list" | "detail";
  title: string;
  action?: ReactNode;
  /** `detail` only — a logo or avatar rendered left of the title. */
  avatar?: ReactNode;
  cards?: PageShellCards;
  /**
   * What the cards' figures cover — company, branch, warehouse, as of when —
   * read before the figures, because the same number means something else for
   * another legal entity. One quiet line above the cards.
   */
  cardsScope?: ReactNode;
  /**
   * Conditions over the whole page — a ledger out of balance, a period
   * closing — read before the figures they call into question (`L-05`).
   * Rendered above the cards.
   */
  banner?: ReactNode;
  tabs?: PageShellTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  /** Table configuration control, rendered at the end of the toolbar row. */
  tableSettings?: ReactNode;
  filterBar?: ReactNode;
  showSearch?: boolean;
  searchValue?: string;
  /**
   * Rarely needed. The field defaults to a plain "Search", because a
   * placeholder listing the searchable columns is longer than the input and
   * gets clipped mid-word — the field then reads as broken rather than
   * helpful. Pass this only when a page searches something genuinely
   * surprising.
   */
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  dataActions?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * The frame every page sits in, in two shapes.
 *
 * Both draw the same header, tabs and actions; they differ in how the body is
 * held. A list page needs its table welded to the toolbar that filters it, so
 * they share one card. A detail page is a stack of independent sections, so the
 * shell stops at the header and lets each section be its own card — wrapping
 * them in a further card is the nesting that makes settings pages look boxed
 * three deep.
 *
 * Filtering itself stays with the page — the shell owns layout and, when
 * uncontrolled, the search input's state.
 *
 * The search placeholder default is a plain English string; pass a
 * translated one from the page.
 */
export function PageShell({
  variant = "list",
  title,
  action,
  avatar,
  cards,
  cardsScope,
  banner,
  tabs,
  activeTab,
  onTabChange,
  tableSettings,
  filterBar,
  showSearch = true,
  searchValue,
  searchPlaceholder,
  onSearchChange,
  dataActions,
  children,
  className,
}: PageShellProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const detailBandRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  useListStickyOffsets({ frameRef, headerRef, toolbarRef, sectionRef });
  useDetailStickyOffset({ frameRef: detailRef, bandRef: detailBandRef });

  const [internalSearch, setInternalSearch] = useState("");
  const search = searchValue ?? internalSearch;
  const setSearch = onSearchChange ?? setInternalSearch;
  const hasDataToolbar = Boolean(tabs?.length || filterBar || showSearch || tableSettings);

  if (variant === "detail") {
    return (
      <div ref={detailRef} className={cn("min-w-0", className)}>
        {/* Negative margins let the sticky band span the gutter, so content
            scrolls under a solid edge instead of appearing beside it. Its own
            bottom padding *is* the gap to the body — adding a second gap below
            it stacks two spacings and pushes the page apart. */}
        <div
          ref={detailBandRef}
          className="sticky top-14 z-sticky -mx-4 bg-surface-muted px-4 pb-4 pt-2 sm:-mx-5 sm:px-5 md:-mx-6 md:px-6 lg:-mx-6 lg:px-6"
        >
          <div className="rounded-[var(--radius-card)] border border-border bg-surface">
            <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                {avatar}
                <H1 className="truncate-safe">{title}</H1>
              </div>
              {action ? (
                <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                  {action}
                </div>
              ) : null}
            </div>
            {tabs && tabs.length > 0 ? (
              <div className="border-t border-border px-5">
                <PageTabs
                  tabs={tabs}
                  activeTab={activeTab}
                  onTabChange={onTabChange}
                  style="underline"
                />
              </div>
            ) : null}
            {/*
              Kotak pencarian milik halaman detail.

              Sebelumnya hanya varian `list` yang merendernya, sehingga halaman
              P-04 yang perlu mencari — pembangun skema formulir — menggambar
              kotaknya sendiri, dengan ukuran dan posisi yang berbeda dari
              seluruh kotak pencarian lain di produk. Yang menentukan apakah
              sebuah halaman punya pencarian adalah apakah ia mencari, bukan
              floorplan-nya.
            */}
            {showSearch ? (
              <div className="border-t border-border px-5 py-3">
                <div className="relative min-w-0 sm:max-w-xs">
                  <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={searchPlaceholder ?? "Search"}
                    className="pl-9"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {banner ? <div className="mb-4 space-y-2">{banner}</div> : null}
        {hasCards(cards) ? (
          <div className="mb-4">
            <CardsRow cards={cards} scope={cardsScope} />
          </div>
        ) : null}

        {children}
      </div>
    );
  }

  return (
    <div ref={frameRef} className={cn("space-y-3", className)}>
      <PageHeader ref={headerRef} title={title} actions={action} />

      {/* Information, so they scroll away with the page. */}
      {banner ? <div className="space-y-2">{banner}</div> : null}
      {hasCards(cards) ? <CardsRow cards={cards} scope={cardsScope} /> : null}

      {hasDataToolbar ? (
        <section
          ref={sectionRef}
          // Height comes from the layout effect above, measured rather than
          // written as a `calc()`: it has to be exact, and Tailwind emits
          // nothing at all for `min-h-[calc(100vh_-_var(--x))]`.
          className="table-frame flex flex-col rounded-[var(--radius-card)] border border-border bg-surface"
        >
          <div
            ref={toolbarRef}
            // Pinned directly under the title, so scrolling a long table never
            // takes its own filters away with it.
            // Carries the card's own top and side borders, pulled out by a
            // pixel so they sit exactly on the section's. At rest the two
            // coincide and nothing doubles; once pinned, the section's top
            // border has scrolled away and this *is* the card's top edge —
            // without it the rounded corners open onto nothing and the outline
            // looks sliced.
            className="sticky top-[var(--list-sticky-top)] z-sticky -mx-px -mt-px flex shrink-0 flex-col gap-3 rounded-t-[var(--radius-card)] border border-border bg-surface p-3 lg:flex-row lg:items-center lg:justify-between"
          >
            {tabs && tabs.length > 0 ? (
              <PageTabs tabs={tabs} activeTab={activeTab} onTabChange={onTabChange} style="pill" />
            ) : null}

            {filterBar || showSearch || tableSettings ? (
              <div
                className={cn(
                  "flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap",
                  tabs?.length && "lg:w-auto",
                )}
              >
                {filterBar}
                {showSearch ? (
                  <div className="relative min-w-0 flex-1 sm:min-w-60">
                    <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={searchPlaceholder ?? "Search"}
                      className="pl-9"
                    />
                  </div>
                ) : null}
                {tableSettings}
              </div>
            ) : null}
          </div>
          {dataActions ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted/40 px-3 py-3">
              {dataActions}
            </div>
          ) : null}
          {children}
        </section>
      ) : (
        children
      )}
    </div>
  );
}
