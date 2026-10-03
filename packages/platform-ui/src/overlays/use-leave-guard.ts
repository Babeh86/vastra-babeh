import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Stop someone from walking away from unsaved work (`C-LeaveGuard`).
 *
 * Two things make the difference between a guard people read and a guard
 * people learn to click through:
 *
 * - **It only fires when there is really something to lose.** Dirtiness is a
 *   comparison with the loaded values, never a flag set on the first
 *   keystroke. A guard that appears after someone types a character and
 *   deletes it is a guard that has taught everyone to dismiss it.
 * - **It names what is lost.** "Discard 4 changed fields and 2 added lines?"
 *   is a question someone can answer. "Are you sure?" asks them to remember
 *   what they did.
 *
 * Why not react-router's `useBlocker`: it only works when the router is
 * created with `createBrowserRouter` (a "data router"). The app router
 * renders plain `<Routes>`/`<Route>` instead, so `useBlocker` throws outside
 * a data router context and cannot be used here. Two real mechanisms are
 * kept instead of a no-op:
 *
 * - A tab close / hard reload is guarded with the actual browser
 *   `beforeunload` event — this is the one thing the browser lets a page
 *   refuse on its own terms, and it always shows the browser's own generic
 *   wording (there is no way to put our sentence in that dialog).
 * - In-app navigation is guarded by wrapping the action that would navigate
 *   away in `guard()`, which holds it and asks first when `dirty` is true.
 *   Call sites that link out of a dirty flow should route their navigation
 *   through `guard()` instead of calling it directly.
 */
export function useLeaveGuard(dirty: boolean) {
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!dirtyRef.current) return;
      event.preventDefault();
      // Chrome requires returnValue to be set for the native prompt to show.
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const guard = useCallback((action: () => void) => {
    if (dirtyRef.current) {
      setPendingAction(() => action);
    } else {
      action();
    }
  }, []);

  return {
    /** True while a navigation (or other guarded action) is being held. */
    blocked: pendingAction !== null,
    /** Wrap an action — a navigate call, a tab change, an overlay dismissal — behind the guard. */
    guard,
    keepEditing: () => setPendingAction(null),
    leave: () => {
      const action = pendingAction;
      setPendingAction(null);
      action?.();
    },
  };
}
