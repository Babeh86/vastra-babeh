import { Backspace } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";

/**
 * Numbers, entered with a thumb (`C-Keypad`).
 *
 * Not a nicety. A terminal is used standing up, often with gloves, and the
 * system keyboard on a tablet covers the screen it was called from — including
 * the total the operator is trying to check. A keypad that is part of the page
 * leaves the page visible.
 *
 * Keys are sized from `--hit-min` at `cozy` density, so this is one of the few
 * components that genuinely requires the density tier rather than merely
 * looking better in it.
 */

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"];

export function Keypad({
  value,
  onChange,
  /** Common amounts, when the terminal has them — cash denominations, pack sizes. */
  shortcuts,
  display = false,
  uom,
  disabled = false,
  labels,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  shortcuts?: { label: string; value: string }[];
  /**
   * Shows what has been keyed, large, above the keys — the operator reads the
   * number they are about to commit where their thumb is, not in a field
   * across the screen. Off by default for a keypad that feeds a visible field.
   */
  display?: boolean;
  /** The unit beside the displayed figure: "12 pcs" is a count, "12" is a guess. */
  uom?: string;
  disabled?: boolean;
  labels?: Partial<Record<KeypadLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };

  function press(key: string) {
    // One decimal point, and never as the first character.
    if (key === "." && (value.includes(".") || value === "")) return;
    onChange(value + key);
  }

  return (
    <div className={cn("space-y-2", className)} data-component="keypad">
      {display ? <KeypadDisplay value={value} uom={uom} label={text.display} /> : null}
      {shortcuts && shortcuts.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {shortcuts.map((shortcut) => (
            <Button
              key={shortcut.value}
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={() => onChange(shortcut.value)}
              className="h-[var(--hit-min)]"
            >
              {shortcut.label}
            </Button>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <Button
            key={key}
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => press(key)}
            className="h-[var(--hit-min)] font-mono text-lg"
          >
            {key}
          </Button>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={disabled || value === ""}
          aria-label={text.backspace}
          onClick={() => onChange(value.slice(0, -1))}
          className="h-[var(--hit-min)]"
        >
          <Backspace className="size-5" />
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        disabled={disabled || value === ""}
        onClick={() => onChange("")}
        className="h-[var(--hit-min)] w-full"
      >
        {text.clear}
      </Button>
    </div>
  );
}

/**
 * The keyed figure, as the operator will commit it. Monospace and tabular so
 * a digit added does not shift the others; announced politely so a screen
 * reader hears each key land.
 */
function KeypadDisplay({ value, uom, label }: { value: string; uom?: string; label: string }) {
  return (
    <output
      aria-label={label}
      aria-live="polite"
      className="flex h-[var(--hit-min)] items-center justify-end rounded-[var(--radius-input)] border border-border bg-surface-muted px-3 font-mono text-display tabular-nums"
      data-slot="keypad-display"
    >
      <span className={cn(!value && "text-muted-foreground")}>{value || "0"}</span>
      {uom ? <span className="ml-2 font-sans text-sm text-muted-foreground">{uom}</span> : null}
    </output>
  );
}

type KeypadLabel = "backspace" | "clear" | "display";

const DEFAULT_LABELS: Record<KeypadLabel, string> = {
  backspace: "Delete the last digit",
  clear: "Clear",
  display: "Keyed quantity",
};
