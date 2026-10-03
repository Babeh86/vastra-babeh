import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@ozwals/utils";

/**
 * A switch has no text of its own, so its name has to come from a prop. Making
 * that a type error rather than a lint warning is the difference between
 * catching it at the call site and finding it in an audit: a switch announced
 * as "button" tells a screen-reader user nothing at all.
 */
type SwitchProps = React.ComponentProps<typeof SwitchPrimitive.Root> &
  ({ "aria-label": string } | { "aria-labelledby": string });

function Switch({ className, ...props }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full border border-transparent shadow-xs transition-all outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-3 rounded-full bg-background ring-0 transition-transform data-[state=checked]:translate-x-[calc(100%-1px)] data-[state=unchecked]:translate-x-0"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
