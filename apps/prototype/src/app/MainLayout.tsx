import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AppShell } from "@ozwals/platform-ui";
import { useAuth } from "@ozwals/auth";
import { languageDefinitions } from "@ozwals/i18n";
import { changeLanguage } from "../core/i18n";
import { appConfig } from "../core/config";
import { useQueues } from "../features/dashboard/dashboard.api";
import { navGroups, renderNavIcon } from "./navigation";
import { filterNavGroups } from "./filterNavGroups";
import { COLOR_THEMES, useThemeMode } from "./theme";

/** Bingkai aplikasi: `AppShell` milik `@ozwals/platform-ui`. */
export function MainLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation("common");
  const { t: ta } = useTranslation("app");
  const { themeMode, setThemeMode, colorTheme, setColorTheme } = useThemeMode();
  const colorThemes = useMemo(() => COLOR_THEMES.map((c) => ({ id: c.id, label: t(`customization.colors.${c.id}`), swatch: [...c.swatch] })), [t]);
  const groups = useMemo(() => filterNavGroups(navGroups, user?.permissions), [user?.permissions]);
  const queuesQuery = useQueues();
  const notifications = useMemo(
    () => (queuesQuery.data ?? []).map((q) => ({ id: q.id, label: ta(`bell.${q.id}`), href: q.href, count: q.count, tone: q.tone })),
    [queuesQuery.data, ta],
  );

  return (
    <AppShell
      groups={groups}
      brandName={appConfig.name}
      brandLogo="/brand/mantaris-mark.png"
      user={user}
      onLogout={() => void logout()}
      languages={languageDefinitions.map((l) => ({ code: l.code, label: l.endonym }))}
      activeLanguage={i18n.language}
      onChangeLanguage={(code) => void changeLanguage(code as "en" | "id")}
      renderIcon={renderNavIcon}
      themeMode={themeMode}
      onThemeModeChange={setThemeMode}
      colorTheme={colorTheme}
      colorThemes={colorThemes}
      onColorThemeChange={setColorTheme}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
