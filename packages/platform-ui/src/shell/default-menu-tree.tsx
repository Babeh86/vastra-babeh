import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@ozwals/utils";
import type { NavigationMenuItem } from "@ozwals/module-sdk";
import { routeIsActive } from "./sidebar-utils";
import { sidebarDenseText, sidebarRowActive, sidebarRowBase } from "./sidebar-styles";

export interface MenuTreeProps {
  item: NavigationMenuItem;
  itemKey: string;
  depth?: number;
  onNavigate: () => void;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  expandedKeys: Set<string>;
  onToggle: (key: string) => void;
}

/**
 * One screen in a module's menu — the rows under an opened module in the
 * labeled sidebar and inside the rail's flyout. Nested `children` expand in
 * place; today's navigation is two levels deep and never uses them.
 */
export function DefaultMenuTree({
  item,
  itemKey,
  depth = 0,
  onNavigate,
  selectedKey,
  onSelect,
  expandedKeys,
  onToggle,
}: MenuTreeProps) {
  const location = useLocation();
  const { t } = useTranslation();
  const translate = (text: string) => t(text, { defaultValue: text });

  const hasChildren = Boolean(item.children?.length);
  const isExpanded = expandedKeys.has(itemKey);
  const isActive = routeIsActive(item.path, location.pathname) || selectedKey === itemKey;

  const rowClass = cn(
    sidebarRowBase,
    "min-h-7",
    isActive && (hasChildren ? "text-primary" : sidebarRowActive),
  );
  const label = <span className={cn("truncate", sidebarDenseText)}>{translate(item.label)}</span>;

  const badge = item.badge ? (
    <span className="ml-auto rounded-[var(--radius-sm)] bg-primary px-1.5 py-0.5 text-[10px] font-medium leading-none text-primary-foreground">
      {item.badge}
    </span>
  ) : null;

  return (
    <div className="relative">
      {hasChildren ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => onToggle(itemKey)}
          className={rowClass}
        >
          {label}
          {badge}
          <span
            aria-hidden
            className={cn(
              "ml-auto text-muted-foreground/60 transition-transform",
              isExpanded && "rotate-90",
            )}
          >
            ›
          </span>
        </button>
      ) : item.path ? (
        <NavLink
          to={item.path}
          aria-current={isActive ? "page" : undefined}
          data-active={isActive || undefined}
          onClick={() => {
            onSelect(itemKey);
            onNavigate();
          }}
          className={rowClass}
        >
          {label}
          {badge}
        </NavLink>
      ) : (
        <button
          type="button"
          onClick={() => {
            onSelect(itemKey);
            onNavigate();
          }}
          className={rowClass}
        >
          {label}
          {badge}
        </button>
      )}

      {hasChildren && isExpanded ? (
        <div className="ml-2 mt-1 space-y-0.5 border-l border-border pl-3">
          {item.children?.map((child) => (
            <DefaultMenuTree
              key={`${itemKey}/${child.id}`}
              item={child}
              itemKey={`${itemKey}/${child.id}`}
              depth={depth + 1}
              onNavigate={onNavigate}
              selectedKey={selectedKey}
              onSelect={onSelect}
              expandedKeys={expandedKeys}
              onToggle={onToggle}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
