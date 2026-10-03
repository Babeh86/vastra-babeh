import { useLayoutEffect, type RefObject } from "react";

/**
 * The same measurement as `useListStickyOffsets`, for the `detail` frame,
 * published as `--detail-sticky-top`.
 *
 * A record page has its own sticky stack — the section anchor bar and the
 * rail both pin under the title band — and it was pinning them at a hardcoded
 * `7.5rem` while the band actually ends at 159px. The anchor bar slid under
 * the title and the rail's first action was cut off by it. The band's height
 * depends on the title wrapping and on whether there are tabs, so the only
 * number that is right on every page is the measured one.
 */
export function useDetailStickyOffset({
  frameRef,
  bandRef,
}: {
  frameRef: RefObject<HTMLDivElement | null>;
  bandRef: RefObject<HTMLDivElement | null>;
}) {
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const band = bandRef.current;
    if (!frame || !band) return;

    const publish = () => {
      const top = 56 + Math.ceil(band.getBoundingClientRect().height);
      frame.style.setProperty("--detail-sticky-top", `${top}px`);
    };

    publish();
    window.addEventListener("resize", publish);
    const observer = new ResizeObserver(publish);
    observer.observe(band);
    return () => {
      window.removeEventListener("resize", publish);
      observer.disconnect();
    };
  }, [frameRef, bandRef]);
}
