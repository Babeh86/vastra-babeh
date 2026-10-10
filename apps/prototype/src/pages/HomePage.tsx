/**
 * @floorplan P-01
 * @reference /design/floorplans/overview
 *
 * Beranda prototipe: pintasan modul (launchpad) dibangun dari menu sidebar,
 * jadi modul baru otomatis muncul di sini. Ganti/tambah KPI per klien.
 */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@ozwals/auth";
import { LaunchpadShortcuts, type LaunchpadTile } from "@ozwals/platform-ui";
import { navGroups, navIcon } from "../app/navigation";
import { filterNavGroups } from "../app/filterNavGroups";

export function HomePage() {
  const { t } = useTranslation("app");
  const { user } = useAuth();
  const tiles = useMemo<LaunchpadTile[]>(
    () =>
      filterNavGroups(navGroups, user?.permissions)
        .flatMap((g) => g.sections)
        .filter((s) => s.path && s.path !== "/" && s.path !== "/home")
        .map((s) => ({ key: s.id, to: s.path!, label: t(s.label), icon: navIcon(s.icon) })),
    [user?.permissions, t],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("home.greeting", { name: user?.name ?? "" })}</h1>
        <p className="text-sm text-muted-foreground">{t("home.subtitle")}</p>
      </div>
      <LaunchpadShortcuts shortcuts={tiles.slice(0, 7)} allTiles={tiles} />
    </div>
  );
}
