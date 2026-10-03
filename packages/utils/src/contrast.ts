/**
 * Which ink a brand colour is labelled with.
 *
 * A product picks its own primary colour, so nothing can be decided in advance
 * about whether text on it should be dark or light — it has to be measured.
 *
 * This lives in `core/branding` rather than inside the theme runtime because
 * two places need the same answer: the runtime, which sets `--brand-ink` for
 * the live theme, and the appearance settings, which previews a colour that is
 * not the live one. Previously the preview hardcoded white, so a pale preset
 * previewed as unreadable and then applied correctly — the swatch disagreed
 * with the thing it was a swatch of.
 */

/** The two inks a brand colour is ever labelled with. */
export const INK_DARK = "#18181b";
export const INK_LIGHT = "#ffffff";

/** WCAG relative luminance of a `#rrggbb` colour. */
function relativeLuminance(hex: string) {
  const [red, green, blue] = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)]
    .map((channel) => Number.parseInt(channel, 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(a: string, b: string) {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort(
    (first, second) => second - first,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Both candidates are measured against the colour, and both are the inks
 * actually returned. An earlier version compared against *pure black* while
 * returning `#18181b`, which overstates the dark option by about 15% of a ratio
 * point — enough to pick it for mid-tone brand colours where white genuinely
 * reads better. `#2a78d6` was one: white is 4.42, `#18181b` is 4.01, and it was
 * labelled dark, which is what made a blue button look broken.
 */
export function readableForeground(hex: string) {
  return contrastRatio(hex, INK_DARK) > contrastRatio(hex, INK_LIGHT) ? INK_DARK : INK_LIGHT;
}
