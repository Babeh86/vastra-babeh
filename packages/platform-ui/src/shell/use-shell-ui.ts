import { createContext, useContext, type ReactNode } from "react";
import type { NavigationGroup } from "@ozwals/module-sdk";

/**
 * `default` is the labeled 240px sidebar; `rail` the compact 80px rail with a
 * short caption under each icon and the module's screens in a flyout.
 */
export type SidebarStyle = "default" | "rail";

export type SidebarAccountVariant = "row" | "compact";

export type RenderNavIcon = (
  icon: string | undefined,
  size?: number,
  options?: { active?: boolean },
) => ReactNode;
/** Skin panel sidebar; diteruskan apa adanya sebagai `data-sidebar-skin`. */
export type SidebarSkin = "flat" | "ink" | "brand" | "gradient";

/** Corner-roundness preset. */
export type RadiusPreset = "none" | "default";

export interface ShellModule {
  id: string;
  label: string;
  description?: string;
  icon?: string;
  home?: string;
  disabled?: boolean;
}

export interface ShellUiState {
  /** Seluruh navigasi — semua modul sekaligus, dan itulah yang dirender sidebar. */
  groups: NavigationGroup[];
  brandName: string;
  /** Optional logo image (URL) drawn in place of the brand initial. */
  brandLogo?: string;
  /**
   * Resolves a `NavigationSection`/`NavigationMenuItem`'s `icon` name to a
   * node. `active` asks for the filled weight the sidebar uses on the module
   * you are in; a renderer that ignores it still works.
   */
  renderIcon: RenderNavIcon;
  /**
   * The signed-in account, drawn by the host at the foot of the sidebar —
   * `row` in the full sidebar, `compact` (avatar only) in the rail. Absent,
   * the sidebar simply has no foot.
   */
  renderAccount?: (variant: SidebarAccountVariant) => ReactNode;
  sidebarStyle: SidebarStyle;
  sidebarSkin: SidebarSkin;
  setSidebarStyle: (style: SidebarStyle) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  sidebarPinned: boolean;
  setSidebarPinned: (pinned: boolean) => void;
  radiusPreset: RadiusPreset;
  setRadiusPreset: (preset: RadiusPreset) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  agentOpen: boolean;
  setAgentOpen: (open: boolean) => void;
  agentDocked: boolean;
  setAgentDocked: (docked: boolean) => void;
  customizationOpen: boolean;
  setCustomizationOpen: (open: boolean) => void;
}

export const ShellUiContext = createContext<ShellUiState | undefined>(undefined);

export function useShellUi(): ShellUiState {
  const ctx = useContext(ShellUiContext);
  if (!ctx) throw new Error("useShellUi must be used within a ShellUiProvider");
  return ctx;
}
