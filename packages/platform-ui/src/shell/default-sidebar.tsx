import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { CaretDown, PushPin, SidebarSimple } from "@phosphor-icons/react";
import { Button } from "@ozwals/ui";
import { cn } from "@ozwals/utils";
import type { NavigationSection } from "@ozwals/module-sdk";
import { useShellUi } from "./shell-context";
import {
  BrandMark,
  DevBadge,
  MenuItemList,
  RailColumn,
  isHeadedGroup,
  splitDeveloperGroups,
  useNavTranslate,
} from "./sidebar-parts";
import { sidebarDenseText, sidebarHeadingClass, sidebarRowActive, sidebarRowBase } from "./sidebar-styles";
import { collectActiveMenuKeys, firstMenuItemPath, sectionHasActiveRoute } from "./sidebar-utils";

/**
 * The labeled sidebar (240px): icon and name for every module, the module you
 * are in opened in place with its screens, Setup below a divider, the
 * developer menu split off at the bottom behind a "Dev" marker, and the
 * account at the foot. Mockup: `/design/explore/sidebar`, variant 2.
 *
 * Pinned (the default) it is a permanent column, and its collapse button
 * switches the shell to the labeled rail (`RailSidebar`). Unpinned it rests
 * as that same labeled rail and expands over the page on hover.
 *
 * `mobile` renders it inside the drawer, whatever the chosen style — a phone
 * has room for the labels and no hover to reveal a flyout.
 */
export function DefaultSidebar({ mobile = false }: { mobile?: boolean }) {
  const {
    groups,
    brandName,
    renderIcon,
    renderAccount,
    setMobileSidebarOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    sidebarPinned,
    setSidebarPinned,
    setSidebarStyle,
    sidebarSkin,
  } = useShellUi();
  const location = useLocation();
  const navigate = useNavigate();
  const translate = useNavTranslate();
  const [selectedMenuKey, setSelectedMenuKey] = useState<string | null>(null);

  const visibleSections = useMemo(() => groups.flatMap((g) => g.sections), [groups]);
  const activeSection = visibleSections.find((s) => sectionHasActiveRoute(s, location.pathname));
  const { main, developer } = splitDeveloperGroups(groups);

  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    () => new Set(activeSection?.items?.length ? [activeSection.id] : []),
  );
  const [expandedMenuKeys, setExpandedMenuKeys] = useState<Set<string>>(() =>
    activeSection?.items
      ? collectActiveMenuKeys(activeSection.items, location.pathname, activeSection.id)
      : new Set(),
  );

  // Arriving in another module by any road — the command menu, a link on a
  // page, the back button — opens it, so the screen you are on is always
  // visible in the menu. Modules you opened yourself stay open.
  const activeSectionId = activeSection?.items?.length ? activeSection.id : null;
  useEffect(() => {
    if (!activeSectionId) return;
    setExpandedSections((prev) =>
      prev.has(activeSectionId) ? prev : new Set(prev).add(activeSectionId),
    );
  }, [activeSectionId]);

  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isCollapsed = sidebarCollapsed && !mobile && !sidebarPinned;

  function toggleSet(setter: typeof setExpandedSections, key: string) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleNavigate() {
    if (mobile) setMobileSidebarOpen(false);
  }

  /**
   * A module with screens opens and lands on its first screen; clicking it
   * again only closes it — closing a menu is not a request to go anywhere.
   */
  function handleSectionClick(section: NavigationSection) {
    const items = section.items ?? [];
    if (items.length === 0) {
      if (section.path) {
        handleNavigate();
        navigate(section.path);
      }
      return;
    }
    const wasExpanded = expandedSections.has(section.id);
    toggleSet(setExpandedSections, section.id);
    if (wasExpanded) return;
    const firstChildPath = firstMenuItemPath(items);
    if (firstChildPath && !sectionHasActiveRoute(section, location.pathname)) {
      handleNavigate();
      navigate(firstChildPath);
    }
  }

  function renderSection(section: NavigationSection, isDeveloper = false) {
    const items = section.items ?? [];
    const hasItems = items.length > 0;
    const isRouteActive = sectionHasActiveRoute(section, location.pathname);
    const isExpanded = expandedSections.has(section.id);
    const content = (
      <>
        <span className="grid size-6 shrink-0 place-items-center">
          {renderIcon(section.icon, 16, { active: isRouteActive })}
        </span>
        <span className={cn("flex-1 truncate", sidebarDenseText)}>{translate(section.label)}</span>
        {isDeveloper ? <DevBadge /> : null}
        {hasItems ? (
          <CaretDown
            size={12}
            aria-hidden
            className={cn(
              "shrink-0 text-muted-foreground/60 transition-transform duration-fast",
              isExpanded && "rotate-180",
            )}
          />
        ) : null}
      </>
    );

    if (!hasItems && section.path) {
      return (
        <NavLink
          key={section.id}
          to={section.path}
          onClick={handleNavigate}
          aria-current={isRouteActive ? "page" : undefined}
          data-active={isRouteActive || undefined}
          className={cn(sidebarRowBase, "mb-0.5", isRouteActive && sidebarRowActive)}
        >
          {content}
        </NavLink>
      );
    }

    return (
      <div key={section.id} className="mb-0.5">
        <button
          type="button"
          onClick={() => handleSectionClick(section)}
          aria-expanded={isExpanded}
          className={cn(sidebarRowBase, isRouteActive && "text-primary")}
        >
          {content}
        </button>
        {isExpanded && hasItems ? (
          <div className="mt-1 ml-5 border-l border-border pl-2">
            <MenuItemList
              section={section}
              onNavigate={handleNavigate}
              selectedKey={selectedMenuKey}
              onSelect={setSelectedMenuKey}
              expandedKeys={expandedMenuKeys}
              onToggle={(key) => toggleSet(setExpandedMenuKeys, key)}
            />
          </div>
        ) : null}
      </div>
    );
  }

  const hoverHandlers = mobile
    ? {}
    : {
        onMouseEnter: () => {
          if (sidebarPinned) return;
          if (collapseTimer.current) clearTimeout(collapseTimer.current);
          if (sidebarCollapsed) setSidebarCollapsed(false);
        },
        onMouseLeave: () => {
          if (sidebarPinned) return;
          collapseTimer.current = setTimeout(() => setSidebarCollapsed(true), 300);
        },
      };

  return (
    <aside
      data-sidebar-skin={sidebarSkin}
      {...hoverHandlers}
      className={cn(
        "flex shrink-0 flex-col border-r border-border bg-background text-sm text-foreground transition-[width,margin] duration-normal",
        // Expanded (even floating over the page) stays at the sidebar layer:
        // above page content (sticky/dropdown) but below overlays, so menus
        // and dialogs opened from the sidebar — the account menu — sit on top.
        "z-sidebar",
        mobile
          ? "h-full w-full"
          : cn(
              "sticky top-0 hidden h-dvh w-20 lg:flex",
              !isCollapsed && "w-60",
              // Unpinned, the expanded sidebar floats over the page instead of
              // pushing it: 240px drawn, 80px (the rail) occupied.
              !isCollapsed && !sidebarPinned && "-mr-40 shadow-edge",
            ),
        isCollapsed && "border-r-0",
      )}
    >
      {isCollapsed ? (
        <RailColumn
          brandName={brandName}
          isActive={(section) => sectionHasActiveRoute(section, location.pathname)}
          onPick={handleSectionClick}
          footer={renderAccount?.("compact")}
        />
      ) : (
        <>
          <div className="flex h-14 shrink-0 items-center gap-2 px-3">
            <BrandMark name={brandName} />
            <span
              className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground"
              title={brandName}
            >
              {brandName}
            </span>
            {mobile ? null : sidebarPinned ? (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setSidebarStyle("rail")}
                aria-label={translate("sidebar.collapse")}
                title={translate("sidebar.collapse")}
              >
                <SidebarSimple size={16} />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setSidebarPinned(true)}
                aria-label={translate("sidebar.pin")}
                title={translate("sidebar.pin")}
              >
                <PushPin size={16} />
              </Button>
            )}
          </div>

          <nav
            aria-label={translate("sidebar.navigationTitle")}
            className="min-h-0 flex-1 overflow-y-auto px-3 py-2"
          >
            {main.map((group, index) =>
              isHeadedGroup(group) ? (
                // Setup scrolls with the modules rather than sitting in a
                // fixed foot: a fixed foot takes ~200px and hides the last
                // module on a 720px screen.
                <div
                  key={group.id}
                  className={cn(index > 0 && "mt-3 border-t border-border pt-3")}
                >
                  <div className={cn(sidebarHeadingClass, "pb-1")}>{translate(group.label)}</div>
                  {group.sections.map((section) => renderSection(section))}
                </div>
              ) : (
                <div key={group.id}>{group.sections.map((section) => renderSection(section))}</div>
              ),
            )}
            {developer.map((group) => (
              <div
                key={group.id}
                className="mt-3 rounded-[var(--radius-button)] border border-dashed border-border"
              >
                {group.sections.map((section) => renderSection(section, true))}
              </div>
            ))}
          </nav>

          {renderAccount ? (
            <div className="shrink-0 border-t border-border px-2 py-2">{renderAccount("row")}</div>
          ) : null}
        </>
      )}
    </aside>
  );
}
