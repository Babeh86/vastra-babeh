import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Pause, Play, Stop } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";

const fmt = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
};

/**
 * Start / pause / finish an operation with a large running clock, compared to
 * the standard time. Controlled by `state` so the server stays the source of
 * truth for when work started; the clock is display only.
 */
export function OperationTimer({
  state,
  startedAt,
  accumulatedSeconds = 0,
  standardMinutes,
  onStart,
  onPause,
  onFinish,
  className,
}: {
  state: "idle" | "running" | "paused" | "done";
  /** ISO time the current running segment started. */
  startedAt?: string;
  /** Seconds from earlier segments (before pauses). */
  accumulatedSeconds?: number;
  standardMinutes?: number;
  onStart: () => void;
  onPause: () => void;
  onFinish: () => void;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (state !== "running") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [state]);

  const running = state === "running" && startedAt ? Math.floor((now - new Date(startedAt).getTime()) / 1000) : 0;
  const elapsed = accumulatedSeconds + Math.max(0, running);
  const over = standardMinutes !== undefined && elapsed > standardMinutes * 60;

  return (
    <div className={cn("space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 text-center", className)}>
      <p className={cn("font-mono text-5xl font-bold tabular-nums", over ? "text-danger" : state === "running" ? "text-primary" : "text-foreground")}>{fmt(elapsed)}</p>
      {standardMinutes !== undefined ? (
        <p className="text-sm text-muted-foreground">
          {t("ui.timer.standard", { min: standardMinutes })}
          {over ? t("ui.timer.over") : ""}
        </p>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        <Button size="touch" disabled={state === "running" || state === "done"} onClick={onStart}>
          <Play weight="fill" /> {state === "paused" ? t("ui.timer.resume") : t("ui.timer.start")}
        </Button>
        <Button size="touch" variant="outline" disabled={state !== "running"} onClick={onPause}>
          <Pause weight="fill" /> {t("ui.timer.pause")}
        </Button>
        <Button size="touch" variant="secondary" disabled={state === "idle" || state === "done"} onClick={onFinish}>
          <Stop weight="fill" /> {t("ui.timer.finish")}
        </Button>
      </div>
    </div>
  );
}
