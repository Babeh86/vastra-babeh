import { Buildings, CaretDown } from "@phosphor-icons/react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuRadioGroup,
} from "@ozwals/ui";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import { cn } from "@ozwals/utils";

export type ScopeUnit = { id: string; name: string; code?: string; indent?: 0 | 1 | 2 };

/**
 * Where the user is working — the boundary that decides which documents
 * exist for this session, not a setting.
 *
 * Renders nothing when there is only one unit to choose: a control whose only
 * option is the one already selected teaches nobody anything.
 */
export function ScopeSwitcher({
  units,
  activeId,
  onChange,
  allLabel = "All",
}: {
  units: ScopeUnit[];
  activeId: string | null;
  onChange: (id: string) => void;
  allLabel?: string;
}) {
  const active = units.find((unit) => unit.id === activeId);
  if (units.length <= 1 || !active) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="hidden shrink-0 gap-1.5 px-2 text-xs sm:flex"
          aria-label={`Switch scope: ${active.name}`}
        >
          <Buildings size={16} className="text-muted-foreground" />
          <span className="max-w-32 truncate font-medium">{active.code ?? active.name}</span>
          <CaretDown size={12} className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-72">
        <DropdownMenuLabel>Scope</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={active.id} onValueChange={onChange}>
          {units.map((unit) => (
            <DropdownMenuPrimitive.RadioItem
              key={unit.id}
              value={unit.id}
              className={cn(
                "relative flex cursor-default select-none items-center gap-2 rounded-md py-2 pr-2 pl-2 text-sm outline-none transition-colors focus:bg-interactive-hover focus:text-primary data-[state=checked]:font-medium",
                unit.indent === 1 && "pl-6",
                unit.indent === 2 && "pl-10",
              )}
            >
              <span className="min-w-0 flex-1 truncate">
                {unit.name === "all" ? allLabel : unit.name}
              </span>
              {unit.code ? (
                <span className="shrink-0 text-xs text-muted-foreground">{unit.code}</span>
              ) : null}
            </DropdownMenuPrimitive.RadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
