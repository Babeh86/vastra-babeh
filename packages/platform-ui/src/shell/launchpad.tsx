import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DotsNine, MagnifyingGlass, type Icon } from "@phosphor-icons/react";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from "@ozwals/ui";
import { cn } from "@ozwals/utils";

export const LAUNCHPAD_TONES = ["blue", "amber", "rose", "green", "teal", "indigo", "violet"] as const;
export type LaunchpadTone = (typeof LAUNCHPAD_TONES)[number] | "neutral";

export type LaunchpadTile = {
  key: string;
  to: string;
  label: string;
  icon: Icon;
  /** Defaults to cycling through `LAUNCHPAD_TONES` by position. */
  tone?: LaunchpadTone;
  /** Red badge — e.g. pending approvals. Hidden when 0. */
  count?: number;
};

export type LaunchpadLabels = {
  open?: string;
  title?: string;
  description?: string;
  search?: string;
  noResults?: (query: string) => string;
  shortcuts?: string;
};

function useDefaultLabels(): Required<LaunchpadLabels> {
  const { t } = useTranslation("common");
  return {
    open: t("ui.launchpad.open"),
    title: t("ui.launchpad.title"),
    description: t("ui.launchpad.description"),
    search: t("ui.launchpad.search"),
    noResults: (q: string) => t("ui.launchpad.noResults", { q }),
    shortcuts: t("ui.launchpad.shortcuts"),
  };
}

const toneStyle = (tone: LaunchpadTone) => ({
  background: `var(--tone-${tone}-bg)`,
  color: `var(--tone-${tone}-fg)`,
});

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1.5 -top-1.5 grid h-[19px] min-w-[19px] place-items-center rounded-full border-2 border-surface bg-danger px-[5px] text-[10.5px] font-extrabold text-white">
      {count}
    </span>
  );
}

/** Every app in one searchable grid, A–Z. Enter opens the first match. */
export function LaunchpadGrid({
  tiles,
  onNavigate,
  labels,
}: {
  tiles: LaunchpadTile[];
  onNavigate?: () => void;
  labels?: LaunchpadLabels;
}) {
  const l = { ...useDefaultLabels(), ...labels };
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const sorted = useMemo(() => [...tiles].sort((a, b) => a.label.localeCompare(b.label)), [tiles]);
  const needle = query.trim().toLocaleLowerCase();
  const visible = needle ? sorted.filter((t) => t.label.toLocaleLowerCase().includes(needle)) : sorted;

  return (
    <div className="flex max-h-[min(640px,calc(100dvh-4rem))] flex-col">
      <label className="relative flex shrink-0 items-center border-b border-border">
        <span className="sr-only">{l.search}</span>
        <MagnifyingGlass className="pointer-events-none absolute left-5 size-[18px] text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !visible[0]) return;
            navigate(visible[0].to);
            onNavigate?.();
          }}
          placeholder={l.search}
          className="h-14 w-full bg-transparent pl-12 pr-14 text-[15px] text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      <div className="overflow-y-auto p-3 sm:p-4">
        {visible.length ? (
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:grid-cols-6">
            {visible.map(({ key, to, icon: Glyph, label, count = 0, tone }, i) => (
              <Link
                key={key}
                to={to}
                onClick={onNavigate}
                className="group flex min-w-0 flex-col items-center gap-2.5 rounded-2xl px-1.5 pb-3 pt-4 text-center transition-colors hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
              >
                <span
                  className="relative grid size-14 place-items-center rounded-[18px] transition-transform group-hover:scale-105"
                  style={toneStyle(tone ?? LAUNCHPAD_TONES[i % LAUNCHPAD_TONES.length]!)}
                >
                  <Glyph className="size-[26px]" />
                  <CountBadge count={count} />
                </span>
                <span className="line-clamp-2 w-full text-[13px] font-semibold leading-tight text-foreground/80">
                  {label}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="py-14 text-center text-sm text-muted-foreground">{l.noResults(query.trim())}</p>
        )}
      </div>
    </div>
  );
}

export function LaunchpadDialog({
  open,
  onOpenChange,
  tiles,
  labels,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tiles: LaunchpadTile[];
  labels?: LaunchpadLabels;
}) {
  const l = { ...useDefaultLabels(), ...labels };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">{l.title}</DialogTitle>
        <DialogDescription className="sr-only">{l.description}</DialogDescription>
        <LaunchpadGrid tiles={tiles} labels={labels} onNavigate={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Header button (nine dots) that opens every app in a modal. */
export function LaunchpadButton({ tiles, labels }: { tiles: LaunchpadTile[]; labels?: LaunchpadLabels }) {
  const l = { ...useDefaultLabels(), ...labels };
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" aria-label={l.open} title={l.open} onClick={() => setOpen(true)}>
        <DotsNine className="size-5" weight="bold" />
      </Button>
      <LaunchpadDialog open={open} onOpenChange={setOpen} tiles={tiles} labels={labels} />
    </>
  );
}

function tileClass() {
  return "flex flex-col items-center gap-2 rounded-2xl px-1 pb-2 pt-2.5 text-center transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35";
}

function TileFace({ icon: Glyph, tone, label, count = 0 }: { icon: Icon; tone: LaunchpadTone; label: string; count?: number }) {
  return (
    <>
      <span className="relative grid size-[50px] place-items-center rounded-[15px]" style={toneStyle(tone)}>
        <Glyph className="size-[23px]" />
        <CountBadge count={count} />
      </span>
      <span className="text-[12.5px] font-semibold leading-tight text-foreground/80">{label}</span>
    </>
  );
}

/**
 * A row of the most-used shortcuts plus an "all apps" tile that opens the
 * full launchpad — good as the first thing on a home page.
 */
export function LaunchpadShortcuts({
  shortcuts,
  allTiles,
  labels,
  className,
}: {
  shortcuts: LaunchpadTile[];
  /** What the "all apps" modal lists. Defaults to `shortcuts`. */
  allTiles?: LaunchpadTile[];
  labels?: LaunchpadLabels;
  className?: string;
}) {
  const l = { ...useDefaultLabels(), ...labels };
  const [open, setOpen] = useState(false);
  return (
    <nav
      aria-label={l.shortcuts}
      className={cn(
        "grid grid-cols-4 gap-1 rounded-[20px] border border-border bg-surface px-4 py-3.5 sm:grid-cols-8",
        className,
      )}
    >
      {shortcuts.map(({ key, to, icon, label, count, tone }, i) => (
        <Link key={key} to={to} className={tileClass()}>
          <TileFace icon={icon} label={label} count={count} tone={tone ?? LAUNCHPAD_TONES[i % LAUNCHPAD_TONES.length]!} />
        </Link>
      ))}
      <button type="button" onClick={() => setOpen(true)} className={tileClass()}>
        <TileFace icon={DotsNine} tone="neutral" label={l.open} />
      </button>
      <LaunchpadDialog open={open} onOpenChange={setOpen} tiles={allTiles ?? shortcuts} labels={labels} />
    </nav>
  );
}
