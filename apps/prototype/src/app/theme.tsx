import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { appConfig } from "../core/config";

export type ThemeMode = "system" | "light" | "dark";
const KEY = "ozp-theme-mode";
const COLOR_KEY = "ozp-color-theme";

/** Colour presets defined in `packages/design-tokens/src/css/themes.css`. Swatch = brand-700 / 300 / 100. */
export const COLOR_THEMES = [
  { id: "sky", swatch: ["#0369a1", "#7dd3fc", "#e0f2fe"] },
  { id: "navy", swatch: ["#15294a", "#a9c1ea", "#e6ecf5"] },
  { id: "emerald", swatch: ["#047857", "#6ee7b7", "#d1fae5"] },
  { id: "graphite", swatch: ["#27272a", "#d4d4d8", "#f4f4f5"] },
] as const;

function readColor(): string {
  try {
    const v = localStorage.getItem(COLOR_KEY);
    if (v && COLOR_THEMES.some((t) => t.id === v)) return v;
  } catch {
    // ignore
  }
  return appConfig.theme;
}

interface ThemeState {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  /** Colour preset: VITE_THEME is the default, the customization panel overrides it per browser. */
  colorTheme: string;
  setColorTheme: (id: string) => void;
}

const ThemeContext = createContext<ThemeState | null>(null);

function readStored(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" || v === "system" ? v : "system";
  } catch {
    return "system";
  }
}

/** Kelas `.dark` di <html> adalah kontrak token desain untuk mode gelap. */
export function ThemeRuntime({ children }: { children: ReactNode }) {
  const [themeMode, setMode] = useState<ThemeMode>(readStored);
  const [colorTheme, setColor] = useState<string>(readColor);

  useEffect(() => {
    const root = document.documentElement;
    if (colorTheme === "sky") delete root.dataset.theme;
    else root.dataset.theme = colorTheme;
  }, [colorTheme]);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const isDark = themeMode === "dark" || (themeMode === "system" && systemDark);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  const value = useMemo(
    () => ({
      themeMode,
      setThemeMode: (mode: ThemeMode) => {
        setMode(mode);
        try {
          localStorage.setItem(KEY, mode);
        } catch {
          // ignore
        }
      },
      colorTheme,
      setColorTheme: (id: string) => {
        setColor(id);
        try {
          localStorage.setItem(COLOR_KEY, id);
        } catch {
          // ignore
        }
      },
    }),
    [themeMode, colorTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeMode(): ThemeState {
  const state = useContext(ThemeContext);
  if (!state) throw new Error("useThemeMode harus di dalam <ThemeRuntime>");
  return state;
}
