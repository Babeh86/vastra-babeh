import type { ReactNode } from "react";
import { DotsThree } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../dropdown-menu";

/**
 * What a row lets you do.
 *
 * **One** inline action, and only with a substantial reason. Everything else
 * goes in the overflow menu. The rule is not tidiness: a row of five icons is
 * five chances to hit the wrong one, on a target the width of a thumb, in a
 * list where every row looks the same.
 */
export type RowAction = {
  id: string;
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

export function RowActions({
  primary,
  actions,
  menuLabel,
  className,
}: {
  /** The one action worth a click of its own. Usually navigation. */
  primary?: ReactNode;
  actions: RowAction[];
  menuLabel: string;
  className?: string;
}) {
  return (
    <span
      className={cn("flex items-center justify-end gap-1", className)}
      data-cell="row-actions"
      // A row that opens its record on click must not open it when the reader is
      // aiming at this cell's menu — the click belongs to the action, not the row.
      onClick={(event) => event.stopPropagation()}
    >
      {primary}
      {actions.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button aria-label={menuLabel} variant="ghost" size="iconSm">
              <DotsThree weight="bold" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {actions.map((action) => (
              <DropdownMenuItem
                key={action.id}
                disabled={action.disabled}
                onSelect={action.onSelect}
                className={
                  action.destructive ? "text-destructive focus:text-destructive" : undefined
                }
              >
                {action.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </span>
  );
}
