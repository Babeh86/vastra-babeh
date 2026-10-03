import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check, Minus } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";

/**
 * A box that is ticked, or not, or partly (`C-Checkbox`).
 *
 * Five places in this product were drawing a raw `<input type="checkbox">`,
 * which is why the tick looked different in the table, the bulk bar and the
 * terminal. The browser's own control cannot be styled to the token set and has
 * no indeterminate *appearance* — only an indeterminate property, which nothing
 * renders.
 *
 * The third state is the reason this exists at all: a header checkbox over a
 * partly-selected page is neither ticked nor empty, and drawing it as empty
 * tells the reader nothing is selected when something is.
 */

export function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        "peer flex size-4 shrink-0 items-center justify-center rounded-[var(--radius-checkbox,0.25rem)] border border-border-strong bg-surface outline-none transition-colors",
        "focus-visible:ring-2 focus-visible:ring-primary/35",
        "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
        "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center">
        {props.checked === "indeterminate" ? (
          <Minus weight="bold" className="size-3" />
        ) : (
          <Check weight="bold" className="size-3" />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
