import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { NavigationGroup } from "@ozwals/module-sdk";
import {
  ShellUiContext,
  type RadiusPreset,
  type ShellModule,
  type ShellUiState,
  type SidebarStyle,
  type SidebarSkin,
  type SidebarAccountVariant,
  type RenderNavIcon,
} from "./use-shell-ui";

export type {
  RadiusPreset,
  ShellModule,
  ShellUiState,
  SidebarStyle,
  SidebarSkin,
  SidebarAccountVariant,
  RenderNavIcon,
};
export { useShellUi } from "./use-shell-ui";

/** Radius tokens `--radius-{sm,md,lg,xl}` cascade into per component tokens
 * (`--radius-card`, `--radius-button`, ...) — see `component.css`. Overriding
 * just these four on `<html>` is enough to re-skin every component at once. */
const RADIUS_SCALE_TOKENS = ["--radius-sm", "--radius-md", "--radius-lg", "--radius-xl"] as const;

/**
 * Applies the chosen radius preset by overriding the primitive radius scale
 * on `<html>` — the mechanism `packages/design-tokens/src/css/primitive.css`
 * already documents in a comment ("Overwritten at runtime by a radius
 * preset, if one is ever added."). Session-only, like the rest of this
 * provider's state: no appearance/tenant store exists yet to persist it.
 */
function useRadiusPresetEffect(radiusPreset: RadiusPreset) {
  useEffect(() => {
    const root = document.documentElement;
    if (radiusPreset === "none") {
      for (const token of RADIUS_SCALE_TOKENS) root.style.setProperty(token, "0px");
    } else {
      for (const token of RADIUS_SCALE_TOKENS) root.style.removeProperty(token);
    }
    return () => {
      for (const token of RADIUS_SCALE_TOKENS) root.style.removeProperty(token);
    };
  }, [radiusPreset]);
}

export interface ShellUiProviderProps {
  groups: NavigationGroup[];
  brandName?: string;
  brandLogo?: string;
  /** Initial sidebar presentation — `default` (labeled, 240px) or `rail` (labeled rail + flyout). */
  defaultSidebarStyle?: SidebarStyle;
  /**
   * Controlled sidebar style. Pass it together with `onSidebarStyleChange`
   * when the host persists the choice (the shell app keeps it in `ui-store`),
   * so the collapse button, the customization panel and the Settings screen
   * all write the same value instead of three copies drifting apart.
   */
  sidebarStyle?: SidebarStyle;
  onSidebarStyleChange?: (style: SidebarStyle) => void;
  /** Controlled pinned state — same contract as `sidebarStyle`. */
  sidebarPinned?: boolean;
  onSidebarPinnedChange?: (pinned: boolean) => void;
  /**
   * Skin panel sidebar: `flat` mengikuti tema, sisanya mewarnai panelnya.
   * Nilainya diteruskan apa adanya sebagai `data-sidebar-skin`, yang dibaca
   * `packages/design-tokens/src/css/sidebar.css` — token-nya sudah ada di sini
   * sejak awal, hanya belum pernah ada yang menuliskannya.
   */
  sidebarSkin?: SidebarSkin;
  /** Initial corner-radius preset applied to `<html>` — see `useRadiusPresetEffect`. */
  defaultRadiusPreset?: RadiusPreset;
  /** Initial collapsed state of the default sidebar — defaults to true (rail mode). */
  defaultSidebarCollapsed?: boolean;
  /**
   * Initial pinned state of the default sidebar — defaults to true: the
   * labeled sidebar stays open beside the page. Unpinned it shows the labeled
   * rail and expands on hover.
   */
  defaultSidebarPinned?: boolean;
  /** Resolves a nav entry's `icon` string to a node — defaults to a plain initial. */
  renderIcon?: RenderNavIcon;
  /** Draws the account at the sidebar's foot — see `ShellUiState.renderAccount`. */
  renderAccount?: (variant: SidebarAccountVariant) => ReactNode;
  children: ReactNode;
}

function defaultRenderIcon(icon: string | undefined): ReactNode {
  if (!icon) return null;
  return <span aria-hidden>{icon.slice(0, 1).toUpperCase()}</span>;
}

/**
 * Shell-internal UI state: which sidebar skin is showing, whether it is
 * pinned open, whether the mobile drawer or the agent panel is open.
 *
 * This is chrome state, not app/domain state, so it lives in a plain context
 * local to these components rather than a global store — there is nothing
 * here another feature needs to read.
 */
export function ShellUiProvider({
  groups,
  brandName = "Ozwals",
  brandLogo,
  defaultSidebarStyle = "default",
  sidebarStyle: controlledSidebarStyle,
  onSidebarStyleChange,
  sidebarPinned: controlledSidebarPinned,
  onSidebarPinnedChange,
  sidebarSkin = "flat",
  defaultRadiusPreset = "default",
  defaultSidebarCollapsed = true,
  defaultSidebarPinned = true,
  renderIcon = defaultRenderIcon,
  renderAccount,
  children,
}: ShellUiProviderProps) {
  const [ownSidebarStyle, setOwnSidebarStyle] = useState<SidebarStyle>(defaultSidebarStyle);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(defaultSidebarCollapsed);
  const [ownSidebarPinned, setOwnSidebarPinned] = useState(defaultSidebarPinned);
  const sidebarStyle = controlledSidebarStyle ?? ownSidebarStyle;
  const sidebarPinned = controlledSidebarPinned ?? ownSidebarPinned;
  const setSidebarStyle = onSidebarStyleChange ?? setOwnSidebarStyle;
  const setSidebarPinned = onSidebarPinnedChange ?? setOwnSidebarPinned;
  const [radiusPreset, setRadiusPreset] = useState<RadiusPreset>(defaultRadiusPreset);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentDocked, setAgentDocked] = useState(false);
  const [customizationOpen, setCustomizationOpen] = useState(false);

  useRadiusPresetEffect(radiusPreset);

  const value = useMemo<ShellUiState>(
    () => ({
      groups,
      brandName,
      brandLogo,
      renderIcon,
      renderAccount,
      sidebarStyle,
      sidebarSkin,
      setSidebarStyle,
      sidebarCollapsed,
      setSidebarCollapsed,
      sidebarPinned,
      setSidebarPinned,
      radiusPreset,
      setRadiusPreset,
      mobileSidebarOpen,
      setMobileSidebarOpen,
      agentOpen,
      setAgentOpen,
      agentDocked,
      setAgentDocked,
      customizationOpen,
      setCustomizationOpen,
    }),
    [
      groups,
      brandName,
      brandLogo,
      renderIcon,
      renderAccount,
      sidebarStyle,
      setSidebarStyle,
      sidebarSkin,
      sidebarCollapsed,
      sidebarPinned,
      setSidebarPinned,
      radiusPreset,
      mobileSidebarOpen,
      agentOpen,
      agentDocked,
      customizationOpen,
    ],
  );

  return <ShellUiContext.Provider value={value}>{children}</ShellUiContext.Provider>;
}
