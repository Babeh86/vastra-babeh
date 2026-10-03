import type { ReactNode } from "react";
import { DotsThree } from "@phosphor-icons/react";
import { Button } from "../button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../dropdown-menu";

/**
 * The page's "…" menu — where actions go once the visible budget is spent.
 *
 * PRINSIP §1: one primary action, at most two secondary ones visible, the rest
 * here. Destructive and irreversible actions (cancel remainder, close, void)
 * live here by default: they are rare, and a button that sits beside "Ship"
 * every day is a button someone presses by mistake.
 *
 * Renders nothing when there is nothing to offer — an empty menu is a promise
 * the page does not keep. It is the page-level sibling of `RowActions`, which
 * does the same for a table row.
 */
export type MoreAction = {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  /** Tints the item; the confirmation it opens still says what happens. */
  destructive?: boolean;
  disabled?: boolean;
};

export function MoreActions({
  actions,
  label = "More actions",
  size = "sm",
}: {
  actions: (MoreAction | null | false | undefined)[];
  /** Accessible name of the trigger, which shows only an icon. */
  label?: string;
  size?: "sm" | "default";
}) {
  const items = actions.filter((action): action is MoreAction => Boolean(action));
  if (items.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size={size} variant="ghost" aria-label={label} title={label}>
          <DotsThree weight="bold" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((action) => (
          <DropdownMenuItem
            key={action.id}
            disabled={action.disabled}
            onSelect={action.onSelect}
            className={action.destructive ? "text-destructive focus:text-destructive" : undefined}
          >
            {action.icon}
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
