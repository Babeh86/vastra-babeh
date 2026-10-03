import { useLayoutEffect, type RefObject } from "react";

/**
 * Publishes where each sticky band in the `list` frame comes to rest.
 *
 * The title's height changes with its description and with how the action
 * buttons wrap, so the offsets are measured rather than guessed — a
 * hardcoded number leaves a gap on one page and an overlap on another. It
 * writes CSS variables straight onto the element instead of React state:
 * this runs on every resize, and re-rendering the page for it would be
 * absurd.
 *
 * A layout effect, not an effect: the offsets have to exist before the first
 * paint, or the toolbar lands in the wrong place for a frame.
 *
 * This mechanism is easy to silently break, so it is kept exactly as measured (including the rounding-up rationale below) rather than
 * "cleaned up".
 */
export function useListStickyOffsets({
  frameRef,
  headerRef,
  toolbarRef,
  sectionRef,
}: {
  frameRef: RefObject<HTMLDivElement | null>;
  headerRef: RefObject<HTMLDivElement | null>;
  toolbarRef: RefObject<HTMLDivElement | null>;
  sectionRef: RefObject<HTMLElement | null>;
}) {
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const header = headerRef.current;
    if (!frame || !header) return;

    const TOP_BAR = 56;
    // Fractional heights, rounded up. `offsetHeight` is an integer, so a band
    // that is really 103.5px tall reports 104 — or the next one reports 103 —
    // and the half pixel becomes a seam that rows bleed through. Rounding up
    // biases every band towards covering its neighbour, which is invisible; a
    // gap is not.
    const heightOf = (el: HTMLElement) => Math.ceil(el.getBoundingClientRect().height);

    const publish = () => {
      const listTop = TOP_BAR + heightOf(header);
      frame.style.setProperty("--list-sticky-top", `${listTop}px`);
      frame.style.setProperty(
        "--table-sticky-top",
        `${listTop + (toolbarRef.current ? heightOf(toolbarRef.current) : 0)}px`,
      );

      // The card fills exactly the space left below the pinned title. Exactly:
      // one pixel too tall and the page can scroll a row half-way behind the
      // column headers, which is the sliced look this whole layout is fighting.
      const section = sectionRef.current;
      if (!section) return;
      const gutter = Number.parseFloat(
        getComputedStyle(frame.closest("main") ?? frame).paddingBottom,
      );
      section.style.minHeight = `${window.innerHeight - listTop - gutter}px`;
    };

    publish();
    window.addEventListener("resize", publish);
    const observer = new ResizeObserver(publish);
    observer.observe(header);
    if (toolbarRef.current) observer.observe(toolbarRef.current);
    return () => {
      window.removeEventListener("resize", publish);
      observer.disconnect();
    };
  }, [frameRef, headerRef, toolbarRef, sectionRef]);
}
