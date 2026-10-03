import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SidebarSimple } from "@phosphor-icons/react";
import { Button } from "@ozwals/ui";
import type { NavigationSection } from "@ozwals/module-sdk";
import { useShellUi } from "./shell-context";
import { DefaultSidebar } from "./default-sidebar";
import { MenuItemList, RailColumn, useNavTranslate } from "./sidebar-parts";
import { firstMenuItemPath, sectionHasActiveRoute } from "./sidebar-utils";

/**
 * The labeled rail (80px): every module an icon with its short name under it,
 * and a module's screens in a flyout on hover or focus. Mockup:
 * `/design/explore/sidebar`, variant 3 — it replaced the icon-only rail,
 * whose nine unlabeled icons had to be guessed one by one.
 *
 * `mobile` falls through to the labeled sidebar: the drawer has the room for
 * labels and a phone has no hover to open a flyout.
 */
export function RailSidebar({ mobile = false }: { mobile?: boolean }) {
  const { brandName, renderAccount, setSidebarStyle, setSidebarPinned, sidebarSkin } =
    useShellUi();
  const translate = useNavTranslate();
  const location = useLocation();
  const navigate = useNavigate();
  const [flyout, setFlyout] = useState<NavigationSection | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [selectedMenuKey, setSelectedMenuKey] = useState<string | null>(null);

  if (mobile) return <DefaultSidebar mobile />;

  function handlePick(section: NavigationSection) {
    const target = section.items?.length ? firstMenuItemPath(section.items) : section.path;
    if (target && !sectionHasActiveRoute(section, location.pathname)) navigate(target);
    if (!section.items?.length) setFlyout(null);
  }

  function expand() {
    // "Expand" means the labeled sidebar that stays open, whatever the
    // hover preference was before the rail was chosen.
    setSidebarPinned(true);
    setSidebarStyle("default");
  }

  return (
    <aside
      data-sidebar-skin={sidebarSkin}
      onMouseLeave={() => setFlyout(null)}
      className="sticky top-0 z-sidebar hidden h-dvh shrink-0 text-sm text-foreground lg:flex"
    >
      <RailColumn
        brandName={brandName}
        isActive={(section) => sectionHasActiveRoute(section, location.pathname)}
        onPick={handlePick}
        onHover={setFlyout}
        footer={
          <>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={expand}
              aria-label={translate("sidebar.expand")}
              title={translate("sidebar.expand")}
            >
              <SidebarSimple size={16} />
            </Button>
            {renderAccount?.("compact")}
          </>
        }
      />

      {flyout ? (
        <div className="absolute inset-y-0 left-full z-popover flex w-60 flex-col border-r border-border bg-surface shadow-edge">
          <div className="flex h-14 shrink-0 items-center px-4">
            <span className="truncate text-sm font-semibold text-foreground">
              {translate(flyout.label)}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            <MenuItemList
              section={flyout}
              onNavigate={() => setFlyout(null)}
              selectedKey={selectedMenuKey}
              onSelect={setSelectedMenuKey}
              expandedKeys={expandedKeys}
              onToggle={(key) =>
                setExpandedKeys((prev) => {
                  const next = new Set(prev);
                  if (next.has(key)) next.delete(key);
                  else next.add(key);
                  return next;
                })
              }
            />
          </div>
        </div>
      ) : null}
    </aside>
  );
}
