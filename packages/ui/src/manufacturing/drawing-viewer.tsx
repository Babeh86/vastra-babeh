import { useTranslation } from "react-i18next";
import { useState } from "react";
import { ArrowsOut, MagnifyingGlassMinus, MagnifyingGlassPlus } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";

export type DrawingRevision = {
  rev: string;
  /** Image (png/jpg/svg) or PDF URL. */
  url: string;
  date?: string;
  note?: string;
  /** Only one revision is released for production at a time. */
  released?: boolean;
};

/**
 * Technical drawing viewer with revision picker — the fabrication / ETO
 * order's reference. Images zoom; PDFs use the browser's own viewer. A
 * non-released revision is flagged so nobody builds from a superseded drawing.
 */
export function DrawingViewer({ title, revisions, className }: { title: string; revisions: DrawingRevision[]; className?: string }) {
  const { t } = useTranslation("common");
  const initial = revisions.find((r) => r.released) ?? revisions[0];
  const [rev, setRev] = useState(initial?.rev);
  const [zoom, setZoom] = useState(1);
  const current = revisions.find((r) => r.rev === rev) ?? initial;
  if (!current) return null;
  const isPdf = current.url.toLowerCase().endsWith(".pdf");

  return (
    <div className={cn("overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <p className="mr-auto text-sm font-semibold">{title}</p>
        <select
          aria-label={t("ui.drawing.revision")}
          value={current.rev}
          onChange={(e) => {
            setRev(e.target.value);
            setZoom(1);
          }}
          className="h-8 rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
        >
          {revisions.map((r) => (
            <option key={r.rev} value={r.rev}>
              Rev {r.rev}
              {r.released ? t("ui.drawing.released") : ""}
              {r.date ? ` · ${r.date}` : ""}
            </option>
          ))}
        </select>
        {!isPdf ? (
          <>
            <Button size="iconSm" variant="ghost" aria-label={t("ui.drawing.zoomOut")} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
              <MagnifyingGlassMinus />
            </Button>
            <span className="w-10 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
            <Button size="iconSm" variant="ghost" aria-label={t("ui.drawing.zoomIn")} onClick={() => setZoom((z) => Math.min(4, z + 0.25))}>
              <MagnifyingGlassPlus />
            </Button>
          </>
        ) : null}
        <Button size="iconSm" variant="ghost" aria-label={t("ui.drawing.openTab")} onClick={() => window.open(current.url, "_blank")}>
          <ArrowsOut />
        </Button>
      </div>
      {!current.released ? (
        <p className="border-b border-warning/40 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning-foreground">
          {t("ui.drawing.notReleased", { rev: current.rev })}
        </p>
      ) : null}
      {current.note ? <p className="border-b border-border px-3 py-1.5 text-xs text-muted-foreground">{current.note}</p> : null}
      <div className="h-[420px] overflow-auto bg-surface-muted">
        {isPdf ? (
          <iframe title={title} src={current.url} className="size-full" />
        ) : (
          <img src={current.url} alt={`${title} rev ${current.rev}`} style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }} className="max-w-none transition-transform" />
        )}
      </div>
    </div>
  );
}
