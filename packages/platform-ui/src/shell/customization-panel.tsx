import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogTitle,
  DialogDescription,
} from "@ozwals/ui";
import { useTranslation } from "react-i18next";
import { cn } from "@ozwals/utils";
import { SettingsOptionGrid } from "./settings-control";
import { useShellUi, type RadiusPreset, type SidebarStyle } from "./shell-context";

/**
 * The theme-mode value/setter shape this panel accepts. Deliberately a local
 * type rather than an import of the app's `ThemeMode` — `packages/
 * platform-ui` must not import from an app (one-way dependency rule),
 * so the app-wide theme runtime is threaded in as plain props instead, the same way
 * `density` already is below.
 */
export type ThemeModePreference = "system" | "light" | "dark";

/** A colour preset the app offers (see `design-tokens/css/themes.css`). */
export type ColorThemeOption = {
  id: string;
  label: string;
  /** Swatch colours shown on the option card — primary first. */
  swatch: string[];
};

/**
 * How the shell looks, as opposed to what is in it. A small modal reachable
 * from the account menu or the header.
 *
 * Theme mode, colour preset, sidebar style, sidebar behaviour (pinned vs.
 * on-hover) and radius preset, each with a live preview beside the controls.
 * All text goes through i18n (`common:customization.*`).
 */
export function CustomizationPanel({
  open,
  onOpenChange,
  density,
  onDensityChange,
  themeMode,
  onThemeModeChange,
  colorTheme,
  colorThemes,
  onColorThemeChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  density?: "comfortable" | "compact";
  onDensityChange?: (density: "comfortable" | "compact") => void;
  /** Wired in from the app's theme runtime — see the type doc above. */
  themeMode?: ThemeModePreference;
  onThemeModeChange?: (mode: ThemeModePreference) => void;
  /** Active colour preset id; the picker shows only when all three are given. */
  colorTheme?: string;
  colorThemes?: ColorThemeOption[];
  onColorThemeChange?: (id: string) => void;
}) {
  const { t } = useTranslation("common");
  const {
    customizationOpen,
    setCustomizationOpen,
    sidebarStyle,
    setSidebarStyle,
    sidebarPinned,
    setSidebarPinned,
    radiusPreset,
    setRadiusPreset,
  } = useShellUi();
  const isOpen = open ?? customizationOpen;
  const setOpen = onOpenChange ?? setCustomizationOpen;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("customization.title")}</DialogTitle>
          <DialogDescription className="mt-1 text-sm font-normal text-muted-foreground">
            {t("customization.description")}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="max-h-[75vh] space-y-5 overflow-y-auto pb-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_14rem]">
            <div className="min-w-0 space-y-5">
              {themeMode && onThemeModeChange ? (
                <SettingsOptionGrid<ThemeModePreference>
                  label={t("customization.theme")}
                  value={themeMode}
                  onChange={onThemeModeChange}
                  columns={3}
                  options={[
                    { id: "system", label: t("customization.themeSystem") },
                    { id: "light", label: t("customization.themeLight") },
                    { id: "dark", label: t("customization.themeDark") },
                  ]}
                />
              ) : null}

              {colorTheme && colorThemes?.length && onColorThemeChange ? (
                <SettingsOptionGrid<string, ColorThemeOption & { description?: string }>
                  label={t("customization.colorTheme")}
                  value={colorTheme}
                  onChange={onColorThemeChange}
                  columns={colorThemes.length >= 4 ? 4 : 2}
                  options={colorThemes}
                  renderPreview={(option) => (
                    <span className="mt-2 flex gap-1" aria-hidden>
                      {option.swatch.map((c) => (
                        <span key={c} className="size-4 rounded-full border border-border" style={{ background: c }} />
                      ))}
                    </span>
                  )}
                />
              ) : null}

              <SettingsOptionGrid<SidebarStyle>
                label={t("customization.sidebarStyle")}
                value={sidebarStyle}
                onChange={setSidebarStyle}
                options={[
                  { id: "default", label: t("customization.sidebarDefault"), description: t("customization.sidebarDefaultDesc") },
                  { id: "rail", label: t("customization.sidebarRail"), description: t("customization.sidebarRailDesc") },
                ]}
              />

              <SettingsOptionGrid<"hover" | "pinned">
                label={t("customization.sidebarPin")}
                value={sidebarPinned ? "pinned" : "hover"}
                onChange={(next) => setSidebarPinned(next === "pinned")}
                options={[
                  { id: "hover", label: t("customization.pinOff"), description: t("customization.pinOffDesc") },
                  { id: "pinned", label: t("customization.pinOn"), description: t("customization.pinOnDesc") },
                ]}
              />

              <SettingsOptionGrid<RadiusPreset>
                label={t("customization.radius")}
                value={radiusPreset}
                onChange={setRadiusPreset}
                options={[
                  { id: "none", label: t("customization.radiusNone") },
                  { id: "default", label: t("customization.radiusDefault") },
                ]}
              />

              {density && onDensityChange ? (
                <SettingsOptionGrid<"comfortable" | "compact">
                  label={t("customization.density")}
                  value={density}
                  onChange={onDensityChange}
                  options={[
                    { id: "comfortable", label: t("customization.densityComfortable") },
                    { id: "compact", label: t("customization.densityCompact") },
                  ]}
                />
              ) : null}
            </div>

            <aside className="min-w-0">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("customization.preview")}
              </h3>
              <CustomizationPreview sidebarStyle={sidebarStyle} radiusPreset={radiusPreset} />
            </aside>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A miniature of the shell, reflecting the pending sidebar-style and
 * radius-preset selections live — before the dialog is applied/closed —
 * without needing the real sidebar's data or routing.
 */
function CustomizationPreview({
  sidebarStyle,
  radiusPreset,
}: {
  sidebarStyle: SidebarStyle;
  radiusPreset: RadiusPreset;
}) {
  const rail = sidebarStyle === "rail";
  const radius = radiusPreset === "none" ? "0px" : "var(--radius-md)";

  return (
    <div
      data-testid="customization-preview"
      data-radius-preset={radiusPreset}
      data-sidebar-style={sidebarStyle}
      className="overflow-hidden rounded-[var(--radius-card)] border border-border"
    >
      <div className="flex h-40">
        <div
          className={cn(
            "flex shrink-0 flex-col gap-1 bg-background p-2 transition-[width]",
            rail ? "w-10 items-center" : "w-24",
          )}
        >
          <span className="mb-1 size-5 shrink-0 bg-primary" style={{ borderRadius: radius }} />
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex h-5 w-full items-center gap-1.5 px-1"
              style={{ borderRadius: radius }}
            >
              <span className="size-2.5 shrink-0 rounded-[2px] bg-foreground/40" />
              {!rail ? <span className="h-1.5 flex-1 rounded-full bg-foreground/20" /> : null}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 space-y-2 bg-surface-muted p-2">
          <div className="border border-border bg-surface p-2" style={{ borderRadius: radius }}>
            <span className="block h-1.5 w-10 rounded-full bg-muted-foreground/40" />
          </div>
          <div className="flex justify-end">
            <span
              className="bg-primary px-2 py-1 text-[10px] font-medium text-primary-foreground"
              style={{ borderRadius: radius }}
            >
              Save
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
