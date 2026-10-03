import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@ozwals/utils";

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
  className,
  sideOffset = 8,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          "z-overlay rounded-md border border-border bg-surface-elevated px-2.5 py-1.5 text-xs text-foreground shadow-[var(--shadow-soft)]",
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
}
