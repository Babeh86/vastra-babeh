import { useTranslation } from "react-i18next";
import * as React from "react";
import { ArrowDown } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";

/**
 * Scroll container for a conversation: sticks to the newest message while the
 * reader is at the bottom, and offers a "jump to latest" button once they
 * scroll up. Pair with `Message` / `Bubble`.
 *
 *   <MessageScroller>
 *     {messages.map((m) => <Message key={m.id} ... />)}
 *   </MessageScroller>
 */
export function MessageScroller({
  className,
  contentClassName,
  children,
  jumpLabel,
}: {
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
  jumpLabel?: string;
}) {
  const { t } = useTranslation("common");
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = React.useState(true);

  const scrollToEnd = React.useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = viewportRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  // New children while the reader is already at the bottom → follow them.
  React.useLayoutEffect(() => {
    if (atBottom) scrollToEnd("auto");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow content changes only
  }, [children]);

  return (
    <div data-slot="message-scroller" className={cn("relative flex min-h-0 flex-col", className)}>
      <div
        ref={viewportRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 24);
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className={cn("flex min-h-full flex-col justify-end gap-4 p-4", contentClassName)}>{children}</div>
      </div>
      <Button
        type="button"
        size="iconSm"
        variant="outline"
        aria-label={jumpLabel ?? t("ui.chat.jump")}
        onClick={() => scrollToEnd()}
        className={cn(
          "absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full transition-[opacity,transform] duration-200",
          atBottom ? "pointer-events-none translate-y-2 opacity-0" : "opacity-100",
        )}
      >
        <ArrowDown />
      </Button>
    </div>
  );
}
