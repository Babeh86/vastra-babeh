import type { Icon } from "@phosphor-icons/react";
import { Plus } from "@phosphor-icons/react";
import { Button } from "../button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../dropdown-menu";

export type QuickCreateAction = {
  label: string;
  href: string;
  icon: Icon;
};

/**
 * Create a record without navigating to its module first.
 *
 * The source component read its entries from an app-level navigation config
 * (`quickCreateActions`, one row per module) filtered by an app-level
 * `useAuthStore`'s permissions. Neither exists in this package — a UI
 * component can't own per-module "create X" actions or a permissions store —
 * so this is simplified to accept the already-filtered list of actions as a
 * prop: the host app decides what modules exist and which ones the current
 * user may create in, and renders only the allowed entries here.
 *
 * It also drops the `react-router` `Link` in favor of a plain anchor, since
 * this package doesn't depend on a router — the host app can still get
 * client-side routing by rendering its own router's Link and passing it
 * through `linkComponent`, otherwise a normal navigation happens.
 */
export function QuickCreateMenu({
  actions,
  label = "Quick create",
  linkComponent: LinkComponent,
}: {
  actions: QuickCreateAction[];
  /** Accessible label / tooltip on the trigger button. */
  label?: string;
  /** Optional router-aware link component, e.g. `react-router`'s `Link`. */
  linkComponent?: React.ComponentType<{
    to: string;
    className?: string;
    children: React.ReactNode;
  }>;
}) {
  if (actions.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="shrink-0" aria-label={label} title={label}>
          <Plus />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-56">
        {actions.map((action) => {
          const ActionIcon = action.icon;
          const content = (
            <>
              <ActionIcon className="size-4" />
              {action.label}
            </>
          );
          return (
            <DropdownMenuItem key={action.href} asChild>
              {LinkComponent ? (
                <LinkComponent to={action.href} className="flex items-center gap-2">
                  {content}
                </LinkComponent>
              ) : (
                <a href={action.href} className="flex items-center gap-2">
                  {content}
                </a>
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
