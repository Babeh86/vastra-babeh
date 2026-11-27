/**
 * Pieces shared by the labeled sidebar (`DefaultSidebar`) and the labeled
 * rail (`RailSidebar`), so the two presentations of one navigation cannot
 * drift apart: row classes, the brand mark, the Dev marker, a module's
 * grouped screen list, and the rail column itself.
 *
 * Two shapes: labeled (240px) and labeled rail (80px).
 */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@ozwals/ui";
import { cn } from "@ozwals/utils";
import type { NavigationGroup, NavigationSection } from "@ozwals/module-sdk";
import { DefaultMenuTree } from "./default-menu-tree";
import { useShellUi } from "./shell-context";
import { groupMenuItems } from "./sidebar-utils";
import { sidebarHeadingClass, sidebarMicroText } from "./sidebar-styles";

export function useNavTranslate() {
  const { t } = useTranslation();
  return (text: string) => t(text, { defaultValue: text });
}

export function BrandMark({ name }: { name: string }) {
  const { brandLogo } = useShellUi();
  if (brandLogo) {
    return <img src={brandLogo} alt={name} className="h-9 w-auto max-w-16 shrink-0 object-contain" />;
  }
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Marks the developer menu — a catalog of running screens, not a place to work. */
export function DevBadge() {
  const translate = useNavTranslate();
  return (
    <Badge
      variant="warning"
      className={cn("shrink-0 px-1.5 py-0 leading-4", sidebarMicroText)}
      title={translate("sidebar.devHint")}
    >
      {translate("sidebar.devBadge")}
    </Badge>
  );
}

/**
 * Splits the navigation into the groups that flow as modules and setup, and
 * the developer groups that sit apart at the very bottom.
 */
export function splitDeveloperGroups(groups: NavigationGroup[]) {
  return {
    main: groups.filter((group) => !group.developer),
    developer: groups.filter((group) => group.developer),
  };
}

/**
 * A group with more than one section is a headed cluster (Setup) and is set
 * off from the modules above it; a single-section group is a module whose
 * own name is its heading.
 */
export function isHeadedGroup(group: NavigationGroup) {
  return group.sections.length > 1;
}

export interface MenuItemListProps {
  section: NavigationSection;
  onNavigate: () => void;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  expandedKeys: Set<string>;
  onToggle: (key: string) => void;
}

/** A module's screens, split under group headings when its items carry `group`. */
export function MenuItemList({
  section,
  onNavigate,
  selectedKey,
  onSelect,
  expandedKeys,
  onToggle,
}: MenuItemListProps) {
  const translate = useNavTranslate();
  const groups = groupMenuItems(section.items ?? []);

  return (
    <div className="space-y-2">
      {groups.map((group) => (
        <div key={group.label ?? "items"} className="space-y-0.5">
          {group.label ? (
            <div className={cn(sidebarHeadingClass, "pt-1 text-muted-foreground/70")}>
              {translate(group.label)}
            </div>
          ) : null}
          {group.items.map((item) => (
            <DefaultMenuTree
              key={item.id}
              item={item}
              itemKey={`${section.id}/${item.id}`}
              onNavigate={onNavigate}
              selectedKey={selectedKey}
              onSelect={onSelect}
              expandedKeys={expandedKeys}
              onToggle={onToggle}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** One module in the labeled rail: icon, and its short name underneath. */
export function RailButton({
  section,
  active,
  developer = false,
  onClick,
  onHover,
}: {
  section: NavigationSection;
  active: boolean;
  developer?: boolean;
  onClick: () => void;
  onHover?: () => void;
}) {
  const { renderIcon } = useShellUi();
  const translate = useNavTranslate();
  const label = translate(section.label);
  const shortLabel = section.shortLabel ? translate(section.shortLabel) : label;

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onHover}
      onFocus={onHover}
      aria-current={active ? "page" : undefined}
      aria-label={shortLabel === label ? undefined : label}
      title={shortLabel === label ? undefined : label}
      className={cn(
        "group flex w-full flex-col items-center gap-0.5 rounded-[var(--radius-button)] px-1 py-1.5 text-foreground/70 outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50",
        active && "text-primary",
        developer && "border border-dashed border-border",
      )}
    >
      <span
        className={cn(
          "grid h-7 w-10 place-items-center rounded-[var(--radius-button)] transition-colors group-hover:bg-primary/5",
          active && "bg-primary/10 group-hover:bg-primary/10",
        )}
      >
        {renderIcon(section.icon, 18, { active })}
      </span>
      <span
        className={cn("w-full truncate text-center font-medium leading-3", sidebarMicroText)}
      >
        {shortLabel}
      </span>
    </button>
  );
}

/**
 * The 80px labeled rail: brand mark, modules, then setup and the developer
 * menu pushed to the bottom (`mt-auto`) — they sit at the foot while there is
 * room and scroll with the modules on a short screen rather than covering
 * them. `footer` (expand button, account) stays fixed below.
 */
export function RailColumn({
  brandName,
  isActive,
  onPick,
  onHover,
  footer,
}: {
  brandName: string;
  isActive: (section: NavigationSection) => boolean;
  onPick: (section: NavigationSection) => void;
  onHover?: (section: NavigationSection | null) => void;
  footer?: ReactNode;
}) {
  const { groups } = useShellUi();
  const translate = useNavTranslate();
  const { main, developer } = splitDeveloperGroups(groups);
  const firstHeaded = main.findIndex(isHeadedGroup);
  const modules = firstHeaded === -1 ? main : main.slice(0, firstHeaded);
  const setup = firstHeaded === -1 ? [] : main.slice(firstHeaded);

  function button(section: NavigationSection, isDeveloper = false) {
    return (
      <RailButton
        key={section.id}
        section={section}
        active={isActive(section)}
        developer={isDeveloper}
        onClick={() => onPick(section)}
        onHover={
          onHover ? () => onHover((section.items?.length ?? 0) > 0 ? section : null) : undefined
        }
      />
    );
  }

  return (
    <div className="flex h-full w-20 shrink-0 flex-col items-center border-r border-border bg-background">
      <div className="flex h-14 w-full shrink-0 items-center justify-center">
        <BrandMark name={brandName} />
      </div>
      <nav
        aria-label={translate("sidebar.navigationTitle")}
        className="flex min-h-0 w-full flex-1 flex-col gap-1 overflow-y-auto px-2 py-1"
      >
        {modules.flatMap((group) => group.sections.map((section) => button(section)))}
        {setup.length > 0 || developer.length > 0 ? (
          <div className="mt-auto flex flex-col gap-1 border-t border-border pt-2">
            {setup.flatMap((group) => group.sections.map((section) => button(section)))}
            {developer.flatMap((group) => group.sections.map((section) => button(section, true)))}
          </div>
        ) : null}
      </nav>
      {footer ? (
        <div className="flex w-full shrink-0 flex-col items-center gap-1 border-t border-border px-2 py-2">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
