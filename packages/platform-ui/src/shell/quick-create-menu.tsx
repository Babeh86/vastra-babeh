import { Plus } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ozwals/ui";
import { useShellUi } from "./shell-context";

export interface QuickCreateAction {
  label: string;
  href: string;
  icon?: string;
}

export interface QuickCreateMenuProps {
  actions?: QuickCreateAction[];
}

/**
 * Create a record without navigating to its module first.
 * Every entry links to the list page that owns the form with `?new=1`.
 */
export function QuickCreateMenu({ actions = [] }: QuickCreateMenuProps) {
  const { renderIcon } = useShellUi();
  const { t } = useTranslation();
  const translate = (text: string) => t(text, { defaultValue: text });

  if (actions.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={translate("quickCreate.label")}
          title={translate("quickCreate.label")}
        >
          <Plus size={18} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-56">
        {actions.map((action) => (
          <DropdownMenuItem key={action.href} asChild>
            <Link to={action.href} className="flex items-center gap-2">
              {action.icon ? (
                <span className="grid size-4 shrink-0 place-items-center">
                  {renderIcon(action.icon, 16)}
                </span>
              ) : null}
              <span>{translate(action.label)}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
