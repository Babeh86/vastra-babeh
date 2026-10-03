import { useTranslation } from "react-i18next";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowsIn, ArrowsOut, Pause, Play } from "@phosphor-icons/react";
import { cn, useFormatterConfig } from "@ozwals/utils";
import { Button } from "../button";

export type WallboardSlide = { id: string; title: string; content: ReactNode };

/**
 * Andon / TV mode for the shop floor: full screen, large type, a live clock,
 * and slides that rotate on their own. Data refresh is the caller's job
 * (e.g. `refetchInterval` on the queries behind each slide).
 */
export function Wallboard({
  title,
  slides,
  rotateSeconds = 20,
  className,
}: {
  title: string;
  slides: WallboardSlide[];
  rotateSeconds?: number;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const { locale } = useFormatterConfig();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [full, setFull] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!playing || slides.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), rotateSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [playing, slides.length, rotateSeconds]);

  useEffect(() => {
    const sync = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFull = () => {
    if (full) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      setFull(false);
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
      setFull(true);
    }
  };

  const slide = slides[index];

  return (
    <div className={cn("flex flex-col bg-background", full ? "fixed inset-0 z-50 p-6" : "min-h-[70vh] rounded-[var(--radius-card)] border border-border p-5", className)}>
      <header className="mb-4 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm uppercase tracking-wider text-muted-foreground">{title}</p>
          <h2 className="truncate text-3xl font-bold">{slide?.title}</h2>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-3xl font-bold">{now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</p>
          <p className="text-sm text-muted-foreground">{now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <div className="flex gap-1 print:hidden">
          <Button variant="outline" size="icon" aria-label={playing ? t("ui.wallboard.pause") : t("ui.wallboard.play")} onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause /> : <Play />}
          </Button>
          <Button variant="outline" size="icon" aria-label={full ? t("ui.exitFullscreen") : t("ui.fullscreen")} onClick={toggleFull}>
            {full ? <ArrowsIn /> : <ArrowsOut />}
          </Button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{slide?.content}</div>
      {slides.length > 1 ? (
        <nav className="mt-4 flex justify-center gap-2">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={s.title}
              onClick={() => setIndex(i)}
              className={cn("h-1.5 rounded-full transition-all", i === index ? "w-10 bg-primary" : "w-4 bg-border")}
            />
          ))}
        </nav>
      ) : null}
    </div>
  );
}
