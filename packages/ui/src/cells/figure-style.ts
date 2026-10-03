import { cn } from "@ozwals/utils";

/**
 * The decisions every figure cell shares — `Money`, `Qty`, `Percent`,
 * `Delta` — in one place, so an amount and a quantity side by side cannot
 * drift apart in size, weight or colour.
 *
 * These are props rather than `className` on purpose (PRINSIP §7): a screen
 * that writes `text-danger-on-tint font-semibold` onto a figure is choosing a
 * colour; a screen that writes `tone="danger"` is saying what the figure
 * means, and the design system chooses the colour.
 */

/**
 * `sm` is a figure under another figure — a value under its quantity.
 * `default` is a table cell or a line of text. `lg` is a figure worth a
 * second look — a subtotal, a balance in a rail. `display` is **the** figure
 * of a page; one per screen.
 */
export type FigureSize = "sm" | "default" | "lg" | "display";

/**
 * What the figure means, not what colour it is. `muted` is context (a
 * comparison column, a figure that is only there to be compared against);
 * `danger` / `warning` are wrong or about to be; `success` is a check that
 * passed. Colour is never the only signal (PRINSIP §4) — words say it too.
 */
export type FigureTone = "default" | "muted" | "danger" | "warning" | "success";

/** `semibold` for the figure that is the news on its line; `medium` for a total beside quieter ones. */
export type FigureWeight = "normal" | "medium" | "semibold";

export const FIGURE_SIZE: Record<FigureSize, string> = {
  sm: "text-xs",
  default: "",
  lg: "text-lg font-semibold leading-snug",
  display: "text-display font-semibold tracking-tight",
};

export const FIGURE_TONE: Record<FigureTone, string> = {
  default: "",
  muted: "text-muted-foreground",
  danger: "text-danger-on-tint",
  warning: "text-warning-on-tint",
  success: "text-success-on-tint",
};

export const FIGURE_WEIGHT: Record<FigureWeight, string> = {
  normal: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
};

/**
 * `end` right-aligns, as every figure in a column must (L-09); `start` is a
 * figure under its own label; `inline` flows in a sentence.
 */
export function figureLayout(inline: boolean, align: "end" | "start") {
  // A figure never breaks inside itself: "Rp 1,284,500," over "000" is two
  // wrong numbers. A container too narrow for it scrolls or truncates.
  return cn(
    "whitespace-nowrap",
    inline ? "inline" : cn("block", align === "end" ? "text-right" : "text-left"),
  );
}

export function figureClasses({
  size = "default",
  tone,
  weight,
}: {
  size?: FigureSize;
  tone?: FigureTone;
  weight?: FigureWeight;
}) {
  return cn(FIGURE_SIZE[size], tone && FIGURE_TONE[tone], weight && FIGURE_WEIGHT[weight]);
}
