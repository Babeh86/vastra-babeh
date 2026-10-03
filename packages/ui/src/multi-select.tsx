import { useMemo, useState } from "react";
import { CaretDown, Check, X } from "@phosphor-icons/react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Button } from "./button";
import { Text } from "./typography";
import { cn } from "@ozwals/utils";

/**
 * Several of a list (`C-MultiSelect`).
 *
 * The two things it has to get right, and the two that ad-hoc versions miss:
 *
 * - **The trigger says what is selected, not how many.** "3 selected" makes the
 *   reader open the menu to find out what they chose; showing the first two and
 *   "+1" does not. A count is only right past the point where names stop
 *   fitting.
 * - **Each selection is removable from the trigger.** Reopening the menu to
 *   deselect one thing is a round trip for something that should be a click.
 *
 * Past about twenty options this is the wrong control — `C-ValueHelp` is the
 * one that can search, filter and show context. `D-04` carries the threshold.
 */

export type MultiSelectOption = { value: string; label: string };

export function MultiSelect({
  options,
  value,
  onChange,
  placeholder,
  /** How many names fit before it collapses to a count. */
  visible = 2,
  disabled = false,
  labels,
  className,
}: {
  options: MultiSelectOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  visible?: number;
  disabled?: boolean;
  labels?: { clear: string; remove: string };
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const text = { clear: "Clear all", remove: "Remove", ...labels };

  const selected = useMemo(
    () => options.filter((option) => value.includes(option.value)),
    [options, value],
  );

  function toggle(option: string) {
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/*
        The chips are real buttons, so the control that opens the menu cannot
        also be a button — a button inside a button is invalid and axe flags it
        as critical. The container is a plain div; the opener is a sibling
        button that fills the remaining width, which keeps the whole row
        clickable without nesting anything.
      */}
      <div
        className={cn(
          "flex min-h-[var(--control-h)] w-full items-center gap-1.5 rounded-[var(--radius-input)] border border-border bg-surface px-2 py-1 text-left text-sm",
          "focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
          disabled && "opacity-50",
          className,
        )}
      >
        <span className="flex min-w-0 flex-wrap items-center gap-1">
          {selected.length === 0 ? (
            <span className="px-1 text-muted-foreground">{placeholder}</span>
          ) : (
            <>
              {selected.slice(0, visible).map((option) => (
                <span
                  key={option.value}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-badge)] bg-surface-muted px-1.5 py-0.5 text-xs"
                >
                  {option.label}
                  {/* Removable without reopening the menu: a round trip to
                        deselect one thing is a round trip for a click. */}
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`${text.remove} ${option.label}`}
                    onClick={() => toggle(option.value)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {selected.length > visible ? (
                <span className="px-1 text-xs text-muted-foreground">
                  +{selected.length - visible}
                </span>
              ) : null}
            </>
          )}
        </span>

        <PopoverTrigger asChild disabled={disabled}>
          <button
            type="button"
            aria-label={placeholder}
            className="ml-auto flex flex-1 items-center justify-end self-stretch outline-none"
          >
            <CaretDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
      </div>

      <PopoverContent className="w-[--radix-popover-trigger-width] p-1" align="start">
        <ul className="max-h-64 overflow-y-auto">
          {options.map((option) => {
            const on = value.includes(option.value);
            return (
              <li key={option.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => toggle(option.value)}
                  className="flex w-full items-center gap-2 rounded-[var(--radius-button)] px-2 py-1.5 text-left text-sm hover:bg-interactive-hover"
                >
                  <Check weight="bold" className={cn("size-3.5 shrink-0", !on && "opacity-0")} />
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
        {selected.length > 0 ? (
          <div className="border-t border-border pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => onChange([])}
            >
              {text.clear}
            </Button>
          </div>
        ) : null}
        {options.length === 0 ? (
          <Text className="px-2 py-3 text-sm text-muted-foreground">—</Text>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
