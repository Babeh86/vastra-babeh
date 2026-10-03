import * as React from "react";
import { Check, CaretDown, CaretLeft, CaretRight, MagnifyingGlass } from "@phosphor-icons/react";
import { DayPicker, getDefaultClassNames, type DropdownProps } from "react-day-picker";
import { Input } from "./input";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "@ozwals/utils";

/**
 * Styled replacement for react-day-picker's native month/year `<select>`, so the
 * in-calendar pickers use the same popover UI as the rest of the design system.
 */
function CalendarDropdown({
  options = [],
  value,
  onChange,
  disabled,
  "aria-label": ariaLabel,
}: DropdownProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const withSearch = options.length > 15;
  const selected = options.find((option) => String(option.value) === String(value));
  const filtered = React.useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.label.toLocaleLowerCase().includes(needle));
  }, [options, query]);

  const choose = (next: number) => {
    onChange?.({
      target: { value: String(next) },
    } as React.ChangeEvent<HTMLSelectElement>);
    setOpen(false);
    setQuery("");
  };

  // When the calendar lives inside a modal Dialog, Radix's scroll lock (react-remove-scroll)
  // swallows native wheel events on this portaled list. Drive the scroll manually via a
  // non-passive listener so mouse-wheel scrolling works everywhere. A callback ref attaches
  // the moment the list node mounts (React 19 runs the returned cleanup on unmount).
  const listRef = React.useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      if (node.scrollHeight <= node.clientHeight) return;
      node.scrollTop += event.deltaY;
      event.preventDefault();
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  // Radix's own content focus is disabled (onOpenAutoFocus below), so the
  // search input focuses itself as soon as it mounts. A callback ref (rather
  // than the `autoFocus` prop, which jsx-a11y flags) keeps this explicit.
  const searchInputRef = React.useCallback((node: HTMLInputElement | null) => {
    node?.focus();
  }, []);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium transition-colors hover:border-primary/30 hover:bg-interactive-hover hover:text-primary focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="truncate">{selected?.label ?? String(value ?? "")}</span>
          <CaretDown className="size-3.5 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-40 p-2"
        align="center"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        {withSearch && (
          <div className="relative mb-2">
            <MagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search…"
              className="h-8 pl-8 text-xs"
            />
          </div>
        )}
        <div ref={listRef} className="max-h-56 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">No results</p>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((option) => {
                const isSelected = String(option.value) === String(value);
                return (
                  <li key={option.value}>
                    <button
                      type="button"
                      disabled={option.disabled}
                      ref={(node) => {
                        if (node && isSelected && open) node.scrollIntoView({ block: "center" });
                      }}
                      onClick={() => choose(option.value)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs transition-colors hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-40",
                        isSelected && "bg-surface-muted font-medium",
                      )}
                    >
                      <span className="truncate">{option.label}</span>
                      {isSelected && <Check className="size-3.5 shrink-0 text-primary" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "dropdown",
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  const defaultClassNames = getDefaultClassNames();

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      captionLayout={captionLayout}
      className={cn("p-2.5 text-sm", className)}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),
        months: cn("relative flex flex-col gap-2.5", defaultClassNames.months),
        month: cn("flex w-full flex-col gap-2.5", defaultClassNames.month),
        nav: cn(
          "pointer-events-none absolute inset-x-0 top-0 flex h-9 items-center justify-between",
          defaultClassNames.nav,
        ),
        button_previous: cn(
          "pointer-events-auto inline-flex size-7 items-center justify-center rounded-[var(--radius-button)] text-muted-foreground transition-colors hover:bg-interactive-hover hover:text-primary disabled:opacity-40",
          defaultClassNames.button_previous,
        ),
        button_next: cn(
          "pointer-events-auto inline-flex size-7 items-center justify-center rounded-[var(--radius-button)] text-muted-foreground transition-colors hover:bg-interactive-hover hover:text-primary disabled:opacity-40",
          defaultClassNames.button_next,
        ),
        month_caption: cn(
          "flex h-9 items-center justify-center px-8",
          defaultClassNames.month_caption,
        ),
        caption_label: cn(
          "flex items-center justify-center gap-1.5 whitespace-nowrap text-xs font-medium leading-none [&_svg]:size-3.5",
          defaultClassNames.caption_label,
        ),
        dropdowns: cn("flex items-center justify-center gap-1.5", defaultClassNames.dropdowns),
        month_grid: cn("w-full border-collapse", defaultClassNames.month_grid),
        weekdays: cn("flex", defaultClassNames.weekdays),
        weekday: cn(
          "w-8 py-1 text-center text-mini font-normal text-muted-foreground",
          defaultClassNames.weekday,
        ),
        week: cn("mt-0.5 flex w-full", defaultClassNames.week),
        day: cn("relative size-8 p-0 text-center text-xs", defaultClassNames.day),
        day_button: cn(
          "inline-flex size-8 items-center justify-center rounded-md font-normal outline-none transition-colors hover:bg-interactive-hover hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30",
          defaultClassNames.day_button,
        ),
        chevron: cn("size-3.5 text-muted-foreground", defaultClassNames.chevron),
        today: cn("font-semibold text-primary", defaultClassNames.today),
        selected: cn(
          "[&_button]:bg-primary [&_button]:font-medium [&_button]:text-primary-foreground [&_button]:hover:bg-primary/90",
          defaultClassNames.selected,
        ),
        outside: cn("text-muted-foreground opacity-40", defaultClassNames.outside),
        disabled: cn(
          "pointer-events-none text-muted-foreground opacity-30",
          defaultClassNames.disabled,
        ),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Dropdown: CalendarDropdown,
        Chevron: ({ orientation, className: chevronClassName, ...chevronProps }) => {
          const Icon =
            orientation === "left" ? CaretLeft : orientation === "right" ? CaretRight : CaretDown;
          return <Icon className={cn("size-4", chevronClassName)} {...chevronProps} />;
        },
      }}
      {...props}
    />
  );
}
