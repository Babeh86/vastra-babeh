import { CaretDown, CaretUp } from "@phosphor-icons/react";
import { Button } from "../button";
import { cn } from "@ozwals/utils";

/**
 * The "Show details / Hide details" switch (PRINSIP §2, progressive
 * disclosure).
 *
 * One component so every screen that hides its rarely-read fields hides them
 * the same way: a quiet ghost button, a caret that says which way it goes,
 * and words that say what happens — not a chevron alone. `Section` and
 * `ObjectHeader` use it for their `collapsible` / `details`; use it directly
 * only for a disclosure that belongs to neither (a "show matching rows"
 * switch above a table).
 *
 * `controls` names the element it opens, so a screen reader announces the
 * relationship rather than a button that mysteriously changes the page.
 */
export function DisclosureToggle({
  open,
  onOpenChange,
  controls,
  showLabel = "Show details",
  hideLabel = "Hide details",
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Id of the region this toggles. */
  controls?: string;
  showLabel?: string;
  hideLabel?: string;
  className?: string;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      aria-expanded={open}
      aria-controls={controls}
      onClick={() => onOpenChange(!open)}
      // The ghost button's own inset is pulled back so its label lines up
      // with the text above it rather than floating a few pixels in.
      className={cn("-ml-2.5 text-muted-foreground hover:text-foreground", className)}
    >
      {open ? <CaretUp aria-hidden /> : <CaretDown aria-hidden />}
      {open ? hideLabel : showLabel}
    </Button>
  );
}
