/**
 * Kontrol tampilan: preset, tema, warna brand, skin sidebar, radius, huruf,
 * skala, densitas — didefinisikan sekali, ditata dua cara (`grid` untuk pop-up,
 * `rows` untuk halaman Setelan).
 *
 * Nilai dan penulisnya di-inject lewat props, bukan dibaca dari store: paket
 * ini dipakai lintas app dan tidak boleh memiliki state aplikasi. Pop-up
 * menerapkan seketika, halaman Setelan mengumpulkan draft — keduanya memakai
 * kontrol yang sama tanpa ditulis dua kali.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check } from "@phosphor-icons/react";
import { Input } from "@ozwals/ui";
import { SettingGroup, SettingRow } from "./setting-primitives";
import {
  appearancePresets,
  brandColorPresets,
  radiusPresets,
  sidebarSkins,
  sidebarStyles,
  type AppearanceSnapshot,
} from "@ozwals/design-tokens";
import { readableForeground } from "@ozwals/utils";
import { cn } from "@ozwals/utils";

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The live look, in the shape presets are written in.
 *
 * Each field is selected on its own and assembled in a `useMemo`: a selector
 * that builds the object itself would return a fresh reference on every store
 * read and re-render forever.
 */

/** Section heading inside the pop-up, where cards would be a card in a card. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

/** Radio group drawn as one connected strip — the options are always few. */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex w-full overflow-hidden rounded-[var(--radius-button)] border border-border"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            "min-w-0 flex-1 truncate px-2 py-1.5 text-xs font-medium transition-colors",
            "border-r border-border last:border-r-0",
            value === option.id
              ? "bg-primary text-primary-foreground"
              : "bg-surface text-muted-foreground hover:bg-interactive-hover hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Swatch + hex input. The draft is local so a half-typed hex never lands.
 *
 * `bare` drops the caption for row layouts, where the `SettingRow` beside it
 * already carries the label and repeating it would say everything twice.
 */
function ColorField({
  label,
  value,
  onChange,
  bare = false,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  bare?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const valid = HEX.test(draft);

  const update = (next: string) => {
    setDraft(next);
    if (HEX.test(next)) onChange(next.toLowerCase());
  };

  const control = (
    <div className="flex items-center gap-2">
      <span className="relative size-9 shrink-0 overflow-hidden rounded-[var(--radius-input)] border border-border-strong">
        <input
          type="color"
          value={value}
          onChange={(event) => update(event.target.value)}
          aria-label={label}
          className="absolute -inset-2 size-14 cursor-pointer border-0 bg-transparent p-0"
        />
      </span>
      <Input
        value={draft}
        onChange={(event) => update(event.target.value)}
        onBlur={() => {
          if (!valid) setDraft(value);
        }}
        maxLength={7}
        spellCheck={false}
        aria-invalid={!valid}
        aria-label={label}
        className={cn("font-mono uppercase", !valid && "border-danger focus-visible:border-danger")}
      />
    </div>
  );

  return bare ? control : <Field label={label}>{control}</Field>;
}

/**
 * A miniature of the shell, painted with the same tokens as the real thing.
 *
 * The sidebar strip carries `data-sidebar-skin`, so the scoped overrides in
 * `styles/tokens/sidebar.css` re-colour it exactly as they re-colour the real
 * sidebar — the preview cannot drift from the product, because it is the
 * product's own CSS.
 */
function Preview({ value: snapshot }: { value: AppearanceSnapshot }) {
  // Snapshot masuk lewat prop, tidak dibaca dari store: paket ini dipakai lintas
  // app dan tidak boleh memiliki state aplikasi. Pemanggilnya yang menyuapi.
  const { t } = useTranslation();
  const rail = snapshot.sidebarStyle === "rail";

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-border">
      <div className="flex h-52">
        <div
          data-sidebar-skin={snapshot.sidebarSkin}
          className={cn(
            "flex shrink-0 flex-col gap-1 bg-background p-2 transition-[width]",
            rail ? "w-11 items-center" : "w-28",
          )}
        >
          <div className="mb-1 flex h-6 items-center gap-1.5">
            <span className="size-5 shrink-0 rounded-[var(--radius-sm)] bg-primary" />
            {!rail ? <span className="h-1.5 w-12 rounded-full bg-foreground/45" /> : null}
          </div>
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className={cn(
                "flex h-6 w-full items-center gap-1.5 rounded-[var(--radius-button)] px-1.5",
                row === 1 && "bg-primary",
              )}
            >
              <span
                className={cn(
                  "size-3 shrink-0 rounded-[2px]",
                  row === 1 ? "bg-primary-foreground" : "bg-foreground/40",
                )}
              />
              {!rail ? (
                <span
                  className={cn(
                    "h-1.5 flex-1 rounded-full",
                    row === 1 ? "bg-primary-foreground/70" : "bg-foreground/25",
                  )}
                />
              ) : null}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 space-y-2 bg-surface-muted p-2.5">
          <div className="flex gap-2">
            {[0, 1].map((card) => (
              <div
                key={card}
                className="min-w-0 flex-1 rounded-[var(--radius-card)] border border-border bg-surface p-2"
              >
                <div className="truncate text-preview-xs leading-3 text-muted-foreground">
                  {t("customization.previewMetric")}
                </div>
                <div className="mt-0.5 text-sm font-semibold numeric text-foreground">
                  {card === 0 ? "128" : "17"}
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
            <div className="flex gap-2 border-b border-border bg-surface-muted px-2 py-1">
              <span className="h-1.5 w-10 rounded-full bg-muted-foreground/50" />
              <span className="h-1.5 w-8 rounded-full bg-muted-foreground/50" />
              <span className="ml-auto h-1.5 w-6 rounded-full bg-muted-foreground/50" />
            </div>
            {[0, 1].map((row) => (
              <div
                key={row}
                className="flex items-center gap-2 border-b border-border px-2 py-1.5 last:border-b-0"
              >
                <span className="h-1.5 w-12 rounded-full bg-foreground/25" />
                <span className="rounded-full bg-secondary px-1.5 py-px text-preview-2xs font-medium text-secondary-foreground">
                  {t("customization.previewStatus")}
                </span>
                <span className="ml-auto h-1.5 w-6 rounded-full bg-foreground/20" />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <span className="rounded-[var(--radius-button)] bg-primary px-2 py-1 text-preview-xs font-medium text-primary-foreground">
              {t("customization.previewAction")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export { Preview as LookPreview };

export type LookPatch = Partial<AppearanceSnapshot>;

/**
 * Every look control, defined once and laid out two ways.
 *
 * `grid` is the pop-up: wide preset cards and paired columns, beside a live
 * preview. `rows` is the settings page, where these sit among the other
 * settings and have to line up with them — opening a modal from inside the
 * settings page to change a setting is a door for the sake of a door.
 *
 * The value and the writer are injected rather than read from the store, so the
 * pop-up can apply live while the settings page collects a draft for its Save
 * button, without the controls being written twice.
 */
export function LookControls({
  value,
  onChange,
  layout,
}: {
  value: AppearanceSnapshot;
  onChange: (patch: LookPatch) => void;
  layout: "grid" | "rows";
}) {
  const { t } = useTranslation();

  const presetMatches = (values: AppearanceSnapshot) =>
    (Object.keys(values) as Array<keyof AppearanceSnapshot>).every(
      (key) => values[key] === value[key],
    );

  const themeOptions = [
    { id: "system" as const, label: t("customization.themeSystem") },
    { id: "light" as const, label: t("customization.themeLight") },
    { id: "dark" as const, label: t("customization.themeDark") },
  ];

  const skinSwatches = (
    <div className="flex flex-wrap gap-2">
      {sidebarSkins.map((skin) => {
        const selected = value.sidebarSkin === skin.id;
        return (
          <button
            key={skin.id}
            type="button"
            onClick={() => onChange({ sidebarSkin: skin.id })}
            aria-pressed={selected}
            title={t(skin.labelKey, { ns: "settings" })}
            className={cn(
              "size-9 rounded-[var(--radius-button)] border transition-shadow",
              selected
                ? "border-primary ring-2 ring-primary/30"
                : "border-border hover:border-primary/40",
            )}
            style={{ background: skin.swatch }}
          >
            <span className="sr-only">{t(skin.labelKey, { ns: "settings" })}</span>
          </button>
        );
      })}
    </div>
  );

  const brandDots = (
    <div className="flex flex-wrap gap-2">
      {brandColorPresets.map((preset) => {
        const selected =
          preset.colors.primary === value.primaryColor &&
          preset.colors.secondary === value.secondaryColor;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() =>
              onChange({
                primaryColor: preset.colors.primary,
                secondaryColor: preset.colors.secondary,
              })
            }
            aria-pressed={selected}
            title={t(`colors.presets.${preset.id}`, { ns: "settings" })}
            className={cn(
              "flex size-9 items-center justify-center rounded-full border-2 transition-colors",
              selected ? "border-primary" : "border-transparent",
            )}
          >
            <span
              className="size-6 rounded-full border border-border-strong"
              style={{ backgroundColor: preset.colors.primary }}
            />
            <span className="sr-only">{t(`colors.presets.${preset.id}`, { ns: "settings" })}</span>
          </button>
        );
      })}
    </div>
  );

  const themeControl = (
    <Segmented
      label={t("customization.theme")}
      value={value.themeMode}
      onChange={(themeMode) => onChange({ themeMode })}
      options={themeOptions}
    />
  );
  const sidebarControl = (
    <Segmented
      label={t("appearance.sidebar.label", { ns: "settings" })}
      value={value.sidebarStyle}
      onChange={(sidebarStyle) => onChange({ sidebarStyle })}
      options={sidebarStyles.map((style) => ({
        id: style.id,
        label: style.label,
      }))}
    />
  );
  const pinControl = (
    <Segmented
      label={t("customization.sidebarPin")}
      value={value.sidebarPinned ? "on" : "off"}
      onChange={(next) => onChange({ sidebarPinned: next === "on" })}
      options={[
        { id: "off" as const, label: t("customization.pinOff") },
        { id: "on" as const, label: t("customization.pinOn") },
      ]}
    />
  );
  const radiusControl = (
    <Segmented
      label={t("appearance.radius.label", { ns: "settings" })}
      value={value.radiusPreset}
      onChange={(radiusPreset) => onChange({ radiusPreset })}
      options={radiusPresets.map((preset) => ({
        id: preset.id,
        label: preset.label,
      }))}
    />
  );

  /** Each preset previews itself: sidebar skin, page, and accent, in strips. */
  const presetCards = (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {appearancePresets.map((preset) => {
        const selected = presetMatches(preset.values);
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChange(preset.values)}
            aria-pressed={selected}
            className={cn(
              "rounded-[var(--radius-card)] border p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
              selected
                ? "border-primary bg-primary/5"
                : "border-border bg-surface hover:bg-interactive-hover",
            )}
          >
            <span
              aria-hidden
              className="flex h-8 overflow-hidden rounded-[var(--radius-sm)] border border-border"
            >
              <span
                data-sidebar-skin={preset.values.sidebarSkin}
                className="w-1/3 bg-background"
                style={
                  {
                    "--brand-base": preset.values.primaryColor,
                    // Measured, not assumed: a pale preset needs dark ink, and
                    // a swatch that disagrees with what applying it does is
                    // worse than no swatch.
                    "--brand-ink": readableForeground(preset.values.primaryColor),
                  } as React.CSSProperties
                }
              />
              <span className="flex-1 bg-surface-muted" />
              <span className="w-1/4" style={{ backgroundColor: preset.values.primaryColor }} />
            </span>
            <span className="mt-1.5 flex items-center gap-1">
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                {t(preset.labelKey)}
              </span>
              {selected ? <Check className="size-3 shrink-0 text-primary" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );

  const brandPair = (
    <div className="space-y-2.5">
      <div className="grid gap-2 sm:grid-cols-2">
        <ColorField
          key={`primary-${value.primaryColor}`}
          label={t("colors.primaryColor", { ns: "settings" })}
          value={value.primaryColor}
          onChange={(primaryColor) => onChange({ primaryColor })}
          bare={layout === "rows"}
        />
        <ColorField
          key={`secondary-${value.secondaryColor}`}
          label={t("colors.secondaryColor", { ns: "settings" })}
          value={value.secondaryColor}
          onChange={(secondaryColor) => onChange({ secondaryColor })}
          bare={layout === "rows"}
        />
      </div>
      {brandDots}
    </div>
  );

  // Both layouts carry the same three groups in the same order, so someone who
  // learns the pop-up recognises the settings page and the other way round.
  if (layout === "rows") {
    return (
      <>
        <SettingGroup
          title={t("customization.groups.preset")}
          description={t("customization.groups.presetDesc")}
        >
          <div className="px-4 py-3.5">{presetCards}</div>
        </SettingGroup>

        <SettingGroup
          title={t("customization.groups.colour")}
          description={t("customization.groups.colourDesc")}
        >
          <SettingRow label={t("customization.theme")}>{themeControl}</SettingRow>
          <SettingRow label={t("customization.brandTitle")} wide>
            {brandPair}
          </SettingRow>
          <SettingRow
            label={t("appearance.sidebarSkin.label", { ns: "settings" })}
            description={t("appearance.sidebarSkin.desc", { ns: "settings" })}
          >
            <div className="flex sm:justify-end">{skinSwatches}</div>
          </SettingRow>
        </SettingGroup>

        <SettingGroup
          title={t("customization.groups.layout")}
          description={t("customization.groups.layoutDesc")}
        >
          <SettingRow label={t("appearance.sidebar.label", { ns: "settings" })}>
            {sidebarControl}
          </SettingRow>
          <SettingRow
            label={t("customization.sidebarPin")}
            description={t("customization.sidebarPinDesc")}
          >
            {pinControl}
          </SettingRow>
          <SettingRow label={t("appearance.radius.label", { ns: "settings" })}>
            {radiusControl}
          </SettingRow>
        </SettingGroup>
      </>
    );
  }

  return (
    <div className="space-y-5">
      <Group title={t("customization.groups.preset")}>{presetCards}</Group>

      <Group title={t("customization.groups.colour")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("customization.theme")}>{themeControl}</Field>
          <Field label={t("appearance.sidebarSkin.label", { ns: "settings" })}>
            {/* Swatches, not a dropdown: the choice is entirely visual and a
                colour name in a list says nothing about the result. */}
            {skinSwatches}
          </Field>
        </div>
        <div className="mt-4">{brandPair}</div>
      </Group>

      <Group title={t("customization.groups.layout")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("appearance.sidebar.label", { ns: "settings" })}>{sidebarControl}</Field>
          <Field label={t("customization.sidebarPin")}>{pinControl}</Field>
          <Field label={t("appearance.radius.label", { ns: "settings" })}>{radiusControl}</Field>
        </div>
      </Group>
    </div>
  );
}
