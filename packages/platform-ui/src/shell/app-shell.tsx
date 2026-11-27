import { useCallback, useState, type ReactNode } from "react";
import type { NavigationGroup } from "@ozwals/module-sdk";
import {
  ShellUiProvider,
  type RenderNavIcon,
  type SidebarAccountVariant,
  type SidebarStyle,
  type SidebarSkin,
} from "./shell-context";
import { AccountMenu } from "./account-menu";
import { AppSidebar } from "./app-sidebar";
import { AppHeader, type AppHeaderProps } from "./app-header";
import { AgentPanel } from "./agent-panel";
import { MobileSidebarDrawer } from "./mobile-sidebar-drawer";
import { ConnectionStatus } from "../overlays/connection-status";
import { JobTray, type Job } from "../overlays/job-feedback";

export interface AppShellProps extends AppHeaderProps {
  children: ReactNode;
  groups: NavigationGroup[];
  brandName?: string;
  /** Logo image URL for the sidebar brand mark (falls back to the name's initial). */
  brandLogo?: string;
  defaultSidebarStyle?: SidebarStyle;
  /** Controlled sidebar style and pinned state — see `ShellUiProviderProps`. */
  sidebarStyle?: SidebarStyle;
  onSidebarStyleChange?: (style: SidebarStyle) => void;
  sidebarPinned?: boolean;
  onSidebarPinnedChange?: (pinned: boolean) => void;
  /** Skin panel sidebar; diteruskan ke `ShellUiProvider`. */
  sidebarSkin?: SidebarSkin;
  renderIcon?: RenderNavIcon;
  fullBleed?: boolean;
}

/**
 * The application frame: sidebar, header, page body and the assistant panel,
 * arranged in one flex row so a docked panel takes a real column.
 */
export function AppShell({
  children,
  groups,
  brandName,
  brandLogo,
  defaultSidebarStyle,
  sidebarStyle,
  onSidebarStyleChange,
  sidebarPinned,
  onSidebarPinnedChange,
  sidebarSkin,
  renderIcon,
  fullBleed = false,
  ...headerProps
}: AppShellProps) {
  const { user, onLogout, isLoggingOut, languages, activeLanguage, onChangeLanguage } =
    headerProps;
  // The account lives at the foot of the sidebar on a wide screen (the header
  // keeps it below `lg`, where the sidebar is a closed drawer). Same menu,
  // same props — only the trigger changes shape.
  const renderAccount = useCallback(
    (variant: SidebarAccountVariant) => (
      <AccountMenu
        variant={variant}
        user={user}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        languages={languages}
        activeLanguage={activeLanguage}
        onChangeLanguage={onChangeLanguage}
      />
    ),
    [user, onLogout, isLoggingOut, languages, activeLanguage, onChangeLanguage],
  );
  // Permanent shell furniture, not app-page state: any screen can queue a job
  // or go offline, so both trays are mounted once here rather than per-page.
  // The shell owns the job state locally.
  const [jobs, setJobs] = useState<Job[]>([]);

  return (
    <ShellUiProvider
      groups={groups}
      brandName={brandName}
      brandLogo={brandLogo}
      defaultSidebarStyle={defaultSidebarStyle}
      sidebarStyle={sidebarStyle}
      onSidebarStyleChange={onSidebarStyleChange}
      sidebarPinned={sidebarPinned}
      onSidebarPinnedChange={onSidebarPinnedChange}
      sidebarSkin={sidebarSkin}
      renderIcon={renderIcon}
      renderAccount={renderAccount}
    >
      <div className="min-h-screen bg-background text-foreground">
        <div className="flex min-h-screen">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <AppHeader {...headerProps} />
            <ConnectionStatus className="mx-4 mt-2 sm:mx-5 md:mx-6" />
            {fullBleed ? (
              <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface-muted">
                {children}
              </main>
            ) : (
              <main className="min-w-0 flex-1 bg-surface-muted px-4 pt-2 pb-4 sm:px-5 md:px-6 md:pt-3 md:pb-6 lg:px-6">
                <div className="mx-auto w-full min-w-0 max-w-7xl">{children}</div>
              </main>
            )}
          </div>
          <AgentPanel />
        </div>
        <MobileSidebarDrawer />
        <JobTray
          jobs={jobs}
          onDismiss={(id) => setJobs((current) => current.filter((job) => job.id !== id))}
        />
      </div>
    </ShellUiProvider>
  );
}
