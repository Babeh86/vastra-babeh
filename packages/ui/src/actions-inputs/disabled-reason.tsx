import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../tooltip";

/**
 * A disabled control that can say why (`D-08`, `L-10.4`).
 *
 * A disabled control with no reason is not an option in this system: if you
 * cannot state the reason, the control should be hidden instead. The reason is
 * the instruction — "Only a sales manager can approve above 10%" tells the
 * reader what to do next, where a greyed button tells them the product is
 * broken.
 *
 * `aria-disabled` rather than `disabled`, and a focusable wrapper: a truly
 * disabled element is removed from the tab order, so a keyboard reader can
 * never reach the explanation. The click is swallowed instead.
 */
export function DisabledReason({
  reason,
  disabled,
  children,
}: {
  reason: string;
  disabled: boolean;
  children: ReactNode;
}) {
  if (!disabled) return <>{children}</>;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            // A truly `disabled` element leaves the tab order entirely, so this
            // non-interactive wrapper is what keeps the reason reachable by
            // keyboard.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            role="group"
            aria-disabled="true"
            aria-label={reason}
            // The control inside is still visually disabled; the wrapper is what
            // stays reachable, so hover and focus both reach the reason (F-16.7).
            className="inline-flex cursor-not-allowed [&>*]:pointer-events-none [&>*]:opacity-50"
            onClickCapture={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            {children}
          </span>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
