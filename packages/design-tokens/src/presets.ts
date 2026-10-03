/**
 * Katalog preset tampilan: tema, gaya & skin sidebar, radius, huruf, skala,
 * densitas, format tanggal/angka/mata uang, dan warna brand bawaan.
 *
 * Tinggal di sini, bukan di dalam sebuah app, karena inilah design token dalam
 * bentuk yang bisa dibaca kode — dan tiga pihak memakainya sekaligus: kontrol
 * di `@ozwals/platform-ui` yang merendernya, runtime di app yang menuliskannya
 * jadi variabel CSS, dan layar Setelan yang menyimpan pilihannya. Selama ia
 * hidup di satu app, dua pihak lainnya harus menjangkau ke dalam app itu.
 */
import type { TableDensity } from "@ozwals/ui";

export type { TableDensity };

export type ThemeMode = "light" | "dark" | "system";
export type SidebarStyle = "rail" | "default";
export type SidebarSkin = "flat" | "ink" | "brand" | "gradient";
export type RadiusPreset = "none" | "default";
export type FontFamilyPreset = "system" | "inter" | "jakarta" | "manrope" | "geist";
export type UiScale = "compact" | "default" | "large";
// Kosakata densitas tabel milik `@ozwals/ui`, tempat komponen tabelnya hidup.

/**
 * Interaction density (F-06). A question about the device, not about taste:
 * 32px is comfortable with a cursor and unusable with a thumb.
 */
export type Density = "compact" | "cozy";
export type DateFormatPreset = "dmy_short" | "dmy_numeric" | "iso";
export type CurrencyDisplay = "symbol" | "code" | "none";
export type NumberFormatPreset = "language" | "dot_comma" | "comma_dot" | "space_comma";

export type BrandColors = {
  primary: string;
  secondary: string;
};

export const defaultBrandColors: BrandColors = {
  primary: "#0369a1",
  secondary: "#e0f2fe",
};

export const sidebarStyles: Array<{
  id: SidebarStyle;
  label: string;
  description: string;
}> = [
  {
    id: "rail",
    label: "Rail",
    description: "Labeled rail with flyout menus — compact, every module still named.",
  },
  {
    id: "default",
    label: "Default",
    description: "Labeled sidebar with the open module's screens in place.",
  },
];

export const radiusPresets: Array<{
  id: RadiusPreset;
  label: string;
  value: string;
}> = [
  { id: "none", label: "None", value: "0px" },
  { id: "default", label: "Default", value: "6px" },
];

// ── Appearance option catalogs ───────────────────────────────────────────────
// Each catalog is the single source of truth for one setting: the ids are what
// `ui-store` persists, the runtime in `app/providers.tsx` applies, and the
// settings page renders. Labels are i18n keys, resolved by the caller.

/**
 * A preset chooses the whole typeface, monospace included.
 *
 * Codes, SKUs and document numbers are set in mono (F-03), so the mono face is
 * part of the choice rather than a separate setting: a sans from one designer
 * beside a mono from another is the kind of mismatch nobody can name but
 * everybody sees. Only Geist ships a matched pair; the rest keep the system
 * mono stack, which costs no network.
 */
const SYSTEM_MONO =
  '"SF Mono", ui-monospace, "Cascadia Code", "SFMono-Regular", Consolas, monospace';

export const fontFamilyPresets: Array<{
  id: FontFamilyPreset;
  labelKey: string;
  /** Google Fonts family spec; empty = use the local system stack, no network. */
  googleFamily: string;
  stack: string;
  monoStack: string;
}> = [
  {
    id: "system",
    labelKey: "appearance.font.system",
    googleFamily: "",
    // Apple's SF Pro when present, without bundling Apple's licensed files.
    stack:
      '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", ui-sans-serif, system-ui, sans-serif',
    monoStack: SYSTEM_MONO,
  },
  {
    id: "inter",
    labelKey: "appearance.font.inter",
    googleFamily: "Inter:wght@400;500;600;700",
    stack: '"Inter", ui-sans-serif, system-ui, sans-serif',
    monoStack: SYSTEM_MONO,
  },
  {
    id: "jakarta",
    labelKey: "appearance.font.jakarta",
    googleFamily: "Plus+Jakarta+Sans:wght@400;500;600;700",
    stack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    monoStack: SYSTEM_MONO,
  },
  {
    id: "manrope",
    labelKey: "appearance.font.manrope",
    googleFamily: "Manrope:wght@400;500;600;700",
    stack: '"Manrope", ui-sans-serif, system-ui, sans-serif',
    monoStack: SYSTEM_MONO,
  },
  {
    id: "geist",
    labelKey: "appearance.font.geist",
    // The only preset that brings its own mono, so both are requested together.
    googleFamily: "Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500",
    stack: '"Geist", ui-sans-serif, system-ui, sans-serif',
    monoStack: '"Geist Mono", ui-monospace, SFMono-Regular, Consolas, monospace',
  },
];

/** Root font size — every rem-based token scales with it. */
export const uiScalePresets: Array<{
  id: UiScale;
  labelKey: string;
  rootFontSize: string;
}> = [
  { id: "compact", labelKey: "appearance.scale.compact", rootFontSize: "14px" },
  { id: "default", labelKey: "appearance.scale.default", rootFontSize: "16px" },
  { id: "large", labelKey: "appearance.scale.large", rootFontSize: "18px" },
];

/**
 * Interaction density. Separate from table row spacing below, and not a
 * duplicate of it: this one sets control heights and hit targets for the whole
 * product, that one tunes how tight the rows are inside whichever mode is
 * active.
 */
export const densityPresets: Array<{
  id: Density;
  labelKey: string;
  descriptionKey: string;
}> = [
  {
    id: "compact",
    labelKey: "appearance.interaction.compact",
    descriptionKey: "appearance.interaction.compactDesc",
  },
  {
    id: "cozy",
    labelKey: "appearance.interaction.cozy",
    descriptionKey: "appearance.interaction.cozyDesc",
  },
];

/** Table row padding — the lever that decides how many rows fit on a screen. */
export const tableDensityPresets: Array<{
  id: TableDensity;
  labelKey: string;
  cellPaddingY: string;
  headerHeight: string;
}> = [
  {
    id: "compact",
    labelKey: "appearance.density.compact",
    cellPaddingY: "0.25rem",
    headerHeight: "2rem",
  },
  {
    id: "default",
    labelKey: "appearance.density.default",
    cellPaddingY: "0.625rem",
    headerHeight: "2.5rem",
  },
  {
    id: "relaxed",
    labelKey: "appearance.density.relaxed",
    cellPaddingY: "1rem",
    headerHeight: "3rem",
  },
];

/** `date-fns` pattern per preset — read through `useFormatters().formatDate`. */
export const dateFormatPresets: Array<{
  id: DateFormatPreset;
  labelKey: string;
  short: string;
  long: string;
}> = [
  {
    id: "dmy_short",
    labelKey: "appearance.dateFormat.dmy_short",
    short: "d MMM",
    long: "d MMM yyyy",
  },
  {
    id: "dmy_numeric",
    labelKey: "appearance.dateFormat.dmy_numeric",
    short: "dd/MM",
    long: "dd/MM/yyyy",
  },
  { id: "iso", labelKey: "appearance.dateFormat.iso", short: "MM-dd", long: "yyyy-MM-dd" },
];

export const currencyDisplayOptions: Array<{
  id: CurrencyDisplay;
  labelKey: string;
}> = [
  { id: "symbol", labelKey: "appearance.currency.symbol" },
  { id: "code", labelKey: "appearance.currency.code" },
  { id: "none", labelKey: "appearance.currency.none" },
];

/**
 * How a number is punctuated — SAP calls it decimal notation, and it is a
 * property of the reader, not of the language they happen to be reading in.
 *
 * Without this setting the separators follow the UI locale, so switching the
 * interface to Japanese reprints every rupiah figure with English separators:
 * `Rp 7,100,500,815` where Indonesia writes `Rp 7.100.500.815`. Finance staff
 * read those digits all day and a moved separator is a factor of a thousand,
 * so the punctuation has to be pinnable independently of the words.
 *
 * `locale` is the locale `Intl` is asked for — chosen only for how it groups
 * and separates digits, never for its language.
 */
export const numberFormatPresets: Array<{
  id: NumberFormatPreset;
  labelKey: string;
  /** Empty = follow the active UI language. */
  locale: string;
}> = [
  { id: "language", labelKey: "appearance.numberFormat.language", locale: "" },
  { id: "dot_comma", labelKey: "appearance.numberFormat.dot_comma", locale: "id-ID" },
  { id: "comma_dot", labelKey: "appearance.numberFormat.comma_dot", locale: "en-US" },
  {
    id: "space_comma",
    labelKey: "appearance.numberFormat.space_comma",
    locale: "fr-FR",
  },
];

/**
 * Currencies a company can be denominated in.
 *
 * `decimals` is the currency's own minor-unit count, and it is not cosmetic:
 * rupiah and yen have none, so printing `Rp 1.250.000,00` is wrong in the same
 * way `$ 1,250,000` is wrong. Amounts are held as integers in the currency's
 * major unit — see the money rule in the workspace README.
 *
 * Names are not translated here: `Intl.DisplayNames` already knows the name of
 * every currency in every language the product speaks.
 */
export const currencies: Array<{ code: string; decimals: number }> = [
  { code: "IDR", decimals: 0 },
  { code: "USD", decimals: 2 },
  { code: "EUR", decimals: 2 },
  { code: "SGD", decimals: 2 },
  { code: "MYR", decimals: 2 },
  { code: "AUD", decimals: 2 },
  { code: "JPY", decimals: 0 },
  { code: "CNY", decimals: 2 },
];

export function currencyDecimals(code: string) {
  return currencies.find((entry) => entry.code === code)?.decimals ?? 2;
}

// `pageSizeOptions` tinggal di `@ozwals/ui` (list-view/table-preferences-store).

/** Where signing in lands. Each entry names the permission it needs. */
export const landingPageOptions: Array<{
  href: string;
  labelKey: string;
  permission?: string;
}> = [
  { href: "/dashboard", labelKey: "nav.sections.dashboard" },
  {
    href: "/sales/quotations",
    labelKey: "nav.items.quotations",
    permission: "sales.quotation.view",
  },
  {
    href: "/sales/orders",
    labelKey: "nav.items.salesOrders",
    permission: "sales.order.view",
  },
  {
    href: "/warehouse/stock",
    labelKey: "nav.items.stock",
    permission: "wh.stock.view",
  },
  {
    href: "/warehouse/deliveries",
    labelKey: "nav.items.deliveryOrders",
    permission: "wh.delivery.view",
  },
  {
    href: "/finance/invoices",
    labelKey: "nav.items.invoices",
    permission: "fi.invoice.view",
  },
  {
    href: "/finance/collections",
    labelKey: "nav.items.collections",
    permission: "fi.collection.view",
  },
];

/**
 * Sidebar colour skins. Each id matches a `[data-sidebar-skin]` block in
 * `styles/tokens/sidebar.css`; `swatch` is only for the settings preview and
 * has no effect on the rendered sidebar.
 */
export const sidebarSkins: Array<{
  id: SidebarSkin;
  labelKey: string;
  /** CSS value for the preview chip in the settings page. */
  swatch: string;
}> = [
  {
    id: "flat",
    labelKey: "appearance.sidebarSkin.flat",
    swatch: "var(--surface-muted)",
  },
  {
    id: "ink",
    labelKey: "appearance.sidebarSkin.ink",
    swatch: "oklch(0.23 0.035 260)",
  },
  {
    id: "brand",
    labelKey: "appearance.sidebarSkin.brand",
    swatch: "var(--primary)",
  },
  {
    id: "gradient",
    labelKey: "appearance.sidebarSkin.gradient",
    swatch:
      "linear-gradient(180deg, color-mix(in oklch, var(--primary) 88%, white), color-mix(in oklch, var(--primary) 78%, black))",
  },
];

// ── Brand colour presets ─────────────────────────────────────────────────────

/** Ready-made primary/secondary pairs offered next to the colour pickers. */
export const brandColorPresets: Array<{ id: string; colors: BrandColors }> = [
  { id: "blue", colors: defaultBrandColors },
  { id: "indigo", colors: { primary: "#4f46e5", secondary: "#a5b4fc" } },
  { id: "ocean", colors: { primary: "#0369a1", secondary: "#67e8f9" } },
  { id: "forest", colors: { primary: "#047857", secondary: "#a7f3d0" } },
  { id: "plum", colors: { primary: "#7e22ce", secondary: "#f0abfc" } },
  { id: "ember", colors: { primary: "#c2410c", secondary: "#fed7aa" } },
];

// ── Appearance presets ───────────────────────────────────────────────────────

/**
 * The slice the Customization modal owns: the look you judge by eye and change
 * on a whim, tried against the modal's live preview.
 *
 * Typeface, interface size and reduced motion are deliberately **not** here.
 * Those are set once for comfort, not compared side by side — and interface
 * size resizes the modal itself as you touch it, which makes it the worst
 * possible control to put inside a pop-up. They live on the Preferences tab
 * with the other set-and-forget settings.
 */
export type AppearanceSnapshot = {
  themeMode: ThemeMode;
  sidebarStyle: SidebarStyle;
  /** Keep the sidebar open instead of letting it expand and collapse on hover. */
  sidebarPinned: boolean;
  sidebarSkin: SidebarSkin;
  radiusPreset: RadiusPreset;
  primaryColor: string;
  secondaryColor: string;
};

/**
 * One-click looks. Each preset is a complete answer rather than a starting
 * point: every field of `AppearanceSnapshot` is set, so picking one can never
 * leave half of a previous look behind.
 *
 * A preset changes the look and nothing else — it will not reach across and
 * reset the typeface or the interface size someone chose for their eyes.
 */
export const appearancePresets: Array<{
  id: string;
  labelKey: string;
  values: AppearanceSnapshot;
}> = [
  {
    id: "default",
    labelKey: "customization.presets.default",
    values: {
      themeMode: "system",
      sidebarStyle: "default",
      sidebarPinned: true,
      sidebarSkin: "flat",
      radiusPreset: "default",
      primaryColor: defaultBrandColors.primary,
      secondaryColor: defaultBrandColors.secondary,
    },
  },
  {
    id: "ink",
    labelKey: "customization.presets.ink",
    values: {
      themeMode: "light",
      sidebarStyle: "default",
      sidebarPinned: true,
      sidebarSkin: "ink",
      radiusPreset: "default",
      primaryColor: "#2a78d6",
      secondaryColor: "#dbeafe",
    },
  },
  {
    // Built for a shop-floor screen: rail sidebar, square corners, and a
    // colour that survives bad lighting.
    id: "operations",
    labelKey: "customization.presets.operations",
    values: {
      themeMode: "light",
      sidebarStyle: "rail",
      sidebarPinned: true,
      sidebarSkin: "ink",
      radiusPreset: "none",
      primaryColor: "#0f766e",
      secondaryColor: "#ccfbf1",
    },
  },
  {
    id: "night",
    labelKey: "customization.presets.night",
    values: {
      themeMode: "dark",
      sidebarStyle: "default",
      sidebarPinned: true,
      sidebarSkin: "gradient",
      radiusPreset: "default",
      primaryColor: "#7c3aed",
      secondaryColor: "#ede9fe",
    },
  },
];
