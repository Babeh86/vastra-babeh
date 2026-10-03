/**
 * Class strings shared by every part of the sidebar — rows, headings, the
 * small type sizes — kept apart from the components so the menu tree and the
 * sidebar parts can both import them without importing each other.
 */
import { cn } from "@ozwals/utils";

// TODO(token): pakai `text-micro`/`text-dense`/`tracking-label` begitu skala huruf dipetakan di `@theme`.
export const sidebarMicroText = "text-[length:var(--text-micro)]";
export const sidebarDenseText = "text-[length:var(--text-dense)]";
const sidebarLabelTracking = "tracking-[var(--tracking-label)]";

/** One row in the sidebar — a module, or a screen under it. */
export const sidebarRowBase =
  "flex min-h-8 w-full items-center gap-2 rounded-[var(--radius-button)] px-2 text-left text-sm font-medium leading-5 text-foreground/70 outline-none transition-colors hover:bg-primary/5 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50";
/** The screen you are on. A module that is merely open only turns `text-primary`. */
export const sidebarRowActive = "bg-primary/10 text-primary";

/** Small uppercase heading: "Setup", or a screen group such as "Stock". */
export const sidebarHeadingClass = cn(
  "px-2 font-medium uppercase text-muted-foreground/60",
  sidebarMicroText,
  sidebarLabelTracking,
);
