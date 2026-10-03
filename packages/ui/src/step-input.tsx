import { Minus, Plus } from "@phosphor-icons/react";
import { Button } from "./button";
import { cn } from "@ozwals/utils";

/**
 * A quantity, nudged (`C-StepInput`).
 *
 * The narrow case a plain number field does badly: small whole counts that
 * people adjust rather than enter — a pack quantity, a line item, a count on a
 * shelf. Two taps beat selecting "12" and typing "13", and on a terminal the
 * buttons are the only usable way.
 *
 * It stays **typable**. A stepper that is buttons only turns entering 240 into
 * a two-hundred-and-forty-tap job, which is how people end up estimating.
 *
 * Wrong for money, wrong for a measured quantity with decimals, wrong past
 * about fifty — `C-NumberField` for all three.
 */

export function StepInput({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  disabled = false,
  "aria-label": ariaLabel,
  labels,
  className,
  ...props
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  /** Required: a bare number input announces as "edit text" and nothing else. */
  "aria-label": string;
  labels?: { decrease: string; increase: string };
  className?: string;
} & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "min" | "max" | "step" | "aria-label"
>) {
  const text = { decrease: "Decrease", increase: "Increase", ...labels };
  const clamp = (next: number) => Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min, next));

  return (
    <div className={cn("inline-flex items-stretch", className)} data-component="step-input">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={text.decrease}
        disabled={disabled || value <= min}
        onClick={() => onChange(clamp(value - step))}
        className="rounded-r-none"
      >
        <Minus />
      </Button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = Number(event.target.value.replace(/[^\d-]/g, ""));
          if (Number.isNaN(next)) return;
          onChange(clamp(next));
        }}
        className="numeric h-[var(--control-h)] w-16 border-y border-border bg-surface text-center text-sm text-foreground outline-none focus-visible:border-primary disabled:opacity-50"
        {...props}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={text.increase}
        disabled={disabled || (max !== undefined && value >= max)}
        onClick={() => onChange(clamp(value + step))}
        className="rounded-l-none"
      >
        <Plus />
      </Button>
    </div>
  );
}
