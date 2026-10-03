import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { cn } from "@ozwals/utils";

/**
 * One of several, and exactly one (`C-Radio`).
 *
 * The distinction from `C-Select` is not aesthetic: a radio group shows every
 * option at once, so it is right when the options themselves are information —
 * three payment terms a reader is comparing — and wrong past about five, where
 * it becomes a wall. `D-04` is where that argument lives.
 *
 * A radio group has no empty state. If "none" is a legal answer it is an
 * option, not the absence of one.
 */

export const RadioGroup = RadioGroupPrimitive.Root;

export function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      className={cn(
        "size-4 shrink-0 rounded-full border border-border-strong bg-surface outline-none transition-colors",
        "focus-visible:ring-2 focus-visible:ring-primary/35",
        "data-[state=checked]:border-primary",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="flex size-full items-center justify-center">
        <span className="size-2 rounded-full bg-primary" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  );
}
