import { useEffect, useMemo, useRef, useState } from "react";
import { Check, MagnifyingGlass } from "@phosphor-icons/react";
import { Input } from "../input";
import { Popover, PopoverContent, PopoverTrigger } from "../popover";
import { cn } from "@ozwals/utils";

export type SearchableSelectOption = {
  value: string;
  label: string;
  searchText?: string;
};

/**
 * Standalone, plain `value`/`onChange` controlled component — no
 * `react-hook-form` dependency.
 */
export type SearchableSelectProps = {
  value: string;
  options: SearchableSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  loadingMessage?: string;
  loading?: boolean;
  disabled?: boolean;
};

export function SearchableSelect({
  value,
  options,
  onChange,
  placeholder = "Select option",
  searchPlaceholder = "Search…",
  emptyMessage = "No options found.",
  loadingMessage = "Loading options…",
  loading = false,
  disabled = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (open) searchInputRef.current?.focus();
  }, [open]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return options;
    return options.filter((option) =>
      `${option.label} ${option.value} ${option.searchText ?? ""}`
        .toLocaleLowerCase()
        .includes(needle),
    );
  }, [options, query]);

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
          className="flex h-8 w-full items-center justify-between gap-3 rounded-[var(--radius-input)] border border-border bg-surface px-3 text-left text-sm outline-none transition-colors hover:border-border-strong focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>
            {selected?.label || value || placeholder}
          </span>
          <MagnifyingGlass className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-2"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className="relative">
          <MagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-8 pl-8"
          />
        </div>
        <div className="mt-2 max-h-64 overflow-y-auto">
          {loading ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">{loadingMessage}</p>
          ) : filtered.length === 0 ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">{emptyMessage}</p>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-2 text-left text-sm hover:bg-surface-hover",
                      option.value === value && "bg-surface-muted",
                    )}
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                      setQuery("");
                    }}
                  >
                    <span className="truncate">{option.label}</span>
                    {option.value === value ? (
                      <Check className="size-3.5 shrink-0 text-primary" />
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
