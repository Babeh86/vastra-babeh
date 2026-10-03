import { useEffect, type RefObject } from "react";

/**
 * When the field takes focus back.
 *
 * - `always` (default) — a terminal (`P-07`) where scanning is the job:
 *   reclaimed whenever focus drifts to something that is not itself a place
 *   to type.
 * - `idle` — a record page with a scan field among other fields (a delivery,
 *   a receipt): taken on mount without scrolling the page, and reclaimed
 *   after a pointer press on something that is not a place to type (a
 *   button) or when focus falls to nothing. Tabbing — to a field or a
 *   button — keeps it there.
 * - `manual` — never grabbed, not even on mount; the person clicks into it.
 */
export type ScanFocusPolicy = "always" | "idle" | "manual";

/** Somewhere a person is deliberately typing or choosing, which a scan must not steal. */
function ownsFocus(element: Element | null): boolean {
  if (!element || element === document.body) return false;
  if (element.closest("[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']")) {
    return true;
  }
  if (element instanceof HTMLElement && element.isContentEditable) return true;
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  );
}

/**
 * `preventScroll` everywhere: a scan field half-way down a receipt must not
 * yank the page to itself on mount or on every reclaim — the reader is
 * looking at the lines, not at the field.
 */
function grab(input: HTMLInputElement) {
  input.focus({ preventScroll: true });
}

export function useScanFocus(
  ref: RefObject<HTMLInputElement | null>,
  paused: boolean,
  focusPolicy: ScanFocusPolicy,
) {
  useEffect(() => {
    if (paused || focusPolicy === "manual") return;
    const input = ref.current;
    if (!input) return;
    if (!ownsFocus(document.activeElement)) grab(input);

    if (focusPolicy === "idle") {
      // After a press on something that is not a place to type — "Receive
      // all", a line's "Scan serials" — the scan field takes the caret back,
      // so the next scan still lands. A press that opened a dialog or moved
      // into a field leaves it where it went. Tabbing is never interrupted:
      // only pointer presses and a caret left on nothing are reclaimed.
      const afterPress = () =>
        window.setTimeout(() => {
          // Someone selecting text to copy keeps their selection.
          if (window.getSelection()?.isCollapsed === false) return;
          if (document.activeElement !== input && !ownsFocus(document.activeElement)) grab(input);
        }, 0);
      const onFocusOut = (event: FocusEvent) => {
        if (event.relatedTarget === null) afterPress();
      };
      document.addEventListener("pointerup", afterPress);
      document.addEventListener("focusout", onFocusOut);
      return () => {
        document.removeEventListener("pointerup", afterPress);
        document.removeEventListener("focusout", onFocusOut);
      };
    }

    const reclaim = () => {
      const active = document.activeElement;
      if (active === input || ownsFocus(active)) return;
      grab(input);
    };
    const timer = window.setInterval(reclaim, 400);
    return () => window.clearInterval(timer);
  }, [ref, paused, focusPolicy]);
}
