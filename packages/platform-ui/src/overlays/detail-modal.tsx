import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@ozwals/ui";
import { H2, Text } from "@ozwals/ui";
import { cn } from "@ozwals/utils";

const sizeClasses = {
  sm: "sm:max-w-md",
  md: "sm:max-w-xl",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
} as const;

export type DetailModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Status badge, pinned to the top-right of the header. */
  status?: ReactNode;
  /** Document actions, rendered under the title. */
  actions?: ReactNode;
  /** Confirm/cancel style buttons, pinned to a bottom bar. */
  footer?: ReactNode;
  size?: keyof typeof sizeClasses;
  children: ReactNode;
};

/**
 * Centered record modal — the standard way to open a row from a list.
 *
 * The header and footer stay put while only the body scrolls, so a long
 * document never pushes its own actions off screen. Height is capped at 85vh
 * and the modal goes full-width on small screens.
 *
 * Built on top of `@ozwals/ui`'s `Dialog` primitive. That package cannot
 * depend on this one (platform-ui sits above ui, never the reverse), so its
 * own simpler modal usages — `config-table-editor.tsx` and
 * `table-settings.tsx` in `packages/ui/src/data-containers/` — intentionally
 * stay on the raw `Dialog` primitive instead of this component, even though
 * their shape is similar. Same one-way boundary, same reasoning as this
 * package's `Wizard` versus the inlined step shell in `import-wizard.tsx`.
 */
export function DetailModal({
  open,
  onOpenChange,
  title,
  description,
  status,
  actions,
  footer,
  size = "lg",
  children,
}: DetailModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // Radix points aria-describedby at its description slot unconditionally
        // and warns when nothing fills it — opt out when there is no description.
        {...(description ? {} : { "aria-describedby": undefined })}
        className={cn(
          "flex max-h-[85vh] w-[calc(100vw-2rem)] max-w-none flex-col",
          sizeClasses[size],
        )}
      >
        <div className="shrink-0 border-b border-border px-5 py-4 pr-14">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <H2 as={DialogTitle} className="truncate">
                {title}
              </H2>
              {description ? (
                <Text as={DialogDescription} className="mt-1 text-muted-foreground">
                  {description}
                </Text>
              ) : null}
            </div>
            {status ? <div className="shrink-0 pt-0.5">{status}</div> : null}
          </div>
          {actions ? <div className="mt-3 flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
