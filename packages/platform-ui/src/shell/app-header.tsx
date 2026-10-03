import type { ReactNode } from "react";
import { Robot, List } from "@phosphor-icons/react";
import { Button } from "@ozwals/ui";
import { cn } from "@ozwals/utils";
import { useShellUi } from "./shell-context";
import { Breadcrumbs } from "./breadcrumbs";
import { CommandMenu } from "./command-menu";
import { CustomizationPanel, type ColorThemeOption, type ThemeModePreference } from "./customization-panel";
import { AccountMenu, type AccountMenuLanguage, type AccountMenuUser } from "./account-menu";
import { NotificationBell, type NotificationEntry } from "./notification-bell";
import { ScopeSwitcher, type ScopeUnit } from "./scope-switcher";
import { QuickCreateMenu, type QuickCreateAction } from "./quick-create-menu";

export interface AppHeaderProps {
  user: AccountMenuUser | null;
  onLogout: () => void;
  isLoggingOut?: boolean;
  notifications?: NotificationEntry[];
  quickCreateActions?: QuickCreateAction[];
  scopeUnits?: ScopeUnit[];
  activeScopeId?: string | null;
  onScopeChange?: (id: string) => void;
  languages?: AccountMenuLanguage[];
  activeLanguage?: string;
  onChangeLanguage?: (code: string) => void;
  /** Threaded down to `CustomizationPanel` — see its doc comment for why this is a prop and not a direct import of the app's theme runtime. */
  themeMode?: ThemeModePreference;
  onThemeModeChange?: (mode: ThemeModePreference) => void;
  /** Colour preset picker in the customization panel — see `CustomizationPanel`. */
  colorTheme?: string;
  colorThemes?: ColorThemeOption[];
  onColorThemeChange?: (id: string) => void;
  /**
   * The product mark, rendered beside the mobile menu button. Below `lg` the
   * sidebar is a closed drawer, so this is the only product mark visible —
   * `platform-ui` stays brand-agnostic, so the caller's own `BrandLogo`
   * (`core/branding`) is threaded in here rather than imported directly.
   */
  logo?: ReactNode;
}

/**
 * Persistent top bar: where you are on the left, search in the middle, who
 * you are on the right — collected into one band of chrome so the sidebar
 * stays only navigation and pages don't repeat their own breadcrumb.
 */
export function AppHeader({
  user,
  onLogout,
  isLoggingOut,
  notifications = [],
  quickCreateActions = [],
  scopeUnits = [],
  activeScopeId = null,
  onScopeChange = () => {},
  languages,
  activeLanguage,
  onChangeLanguage,
  themeMode,
  onThemeModeChange,
  colorTheme,
  colorThemes,
  onColorThemeChange,
  logo,
}: AppHeaderProps) {
  const { setMobileSidebarOpen, agentOpen, setAgentOpen } = useShellUi();

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-background px-4 sm:px-5 md:px-6 lg:px-6">
      <div className="mx-auto flex h-14 w-full min-w-0 max-w-7xl items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 lg:hidden"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <List size={20} />
          </Button>
          {logo ? <span className="shrink-0 lg:hidden">{logo}</span> : null}
          <div className="hidden min-w-0 lg:block">
            <Breadcrumbs />
          </div>
        </div>

        <div className="hidden w-full max-w-sm shrink-0 md:block">
          <CommandMenu trigger="bar" />
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
          <ScopeSwitcher units={scopeUnits} activeId={activeScopeId} onChange={onScopeChange} />
          <QuickCreateMenu actions={quickCreateActions} />
          <Button
            variant="ghost"
            size="icon"
            className={cn("shrink-0", agentOpen && "bg-interactive-hover text-primary")}
            aria-pressed={agentOpen}
            onClick={() => setAgentOpen(!agentOpen)}
            aria-label="Open assistant"
            title="Open assistant"
          >
            <Robot size={18} />
          </Button>
          <NotificationBell items={notifications} />
          {/* From `lg` up the account sits at the foot of the sidebar. */}
          <div className="lg:hidden">
            <AccountMenu
              user={user}
              onLogout={onLogout}
              isLoggingOut={isLoggingOut}
              languages={languages}
              activeLanguage={activeLanguage}
              onChangeLanguage={onChangeLanguage}
            />
          </div>
        </div>
      </div>

      <CustomizationPanel
        themeMode={themeMode}
        onThemeModeChange={onThemeModeChange}
        colorTheme={colorTheme}
        colorThemes={colorThemes}
        onColorThemeChange={onColorThemeChange}
      />
    </header>
  );
}
