import { useEffect, useState } from "react";

export type ConnectionState = "online" | "offline" | "reconnecting";

/**
 * The real, browser-level signal behind `ConnectionStatus`.
 *
 * A durable offline queue is out of scope — `ConnectionStatus` takes the
 * queue as a plain prop instead. What *is* real is connectivity detection
 * itself: `navigator.onLine` plus the `online`/`offline` window events. `"reconnecting"` is a
 * transient state entered right after the browser reports `online` again —
 * long enough to distinguish "just came back" from "has been online for a
 * while" — since the browser gives no such event of its own.
 */
export function useConnectionStatus(): ConnectionState {
  const [state, setState] = useState<ConnectionState>(() =>
    typeof navigator === "undefined" || navigator.onLine ? "online" : "offline",
  );

  useEffect(() => {
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

    function handleOnline() {
      setState("reconnecting");
      reconnectTimer = setTimeout(() => setState("online"), 1500);
    }

    function handleOffline() {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      setState("offline");
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, []);

  return state;
}
