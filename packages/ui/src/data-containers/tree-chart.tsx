import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowsIn, ArrowsOut, Printer } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";

export type TreeChartNode<T> = T & { id: string; children?: TreeChartNode<T>[] };

export type TreeChartLabels = { print?: string; fullscreen?: string; exitFullscreen?: string };

/**
 * Top-down hierarchy chart — org structure, branches, cost centres, BOM.
 * Each node renders inside a card via `renderNode`; connectors are pure CSS
 * (`.tree-chart-*` in the theme preset). The canvas scrolls, prints, and goes
 * full screen (CSS overlay first, native fullscreen as an enhancement).
 *
 *   <TreeChart roots={units} renderNode={(u) => <><Badge>{u.type}</Badge><h3>{u.name}</h3></>} />
 */
export function TreeChart<T>({
  roots,
  renderNode,
  cardWidth,
  className,
  showControls = true,
  labels,
}: {
  roots: TreeChartNode<T>[];
  renderNode: (node: TreeChartNode<T>) => ReactNode;
  /** CSS width of each card, e.g. `"17rem"` for content-heavy nodes. */
  cardWidth?: string;
  className?: string;
  showControls?: boolean;
  labels?: TreeChartLabels;
}) {
  const { t } = useTranslation("common");
  const l = { print: t("ui.print"), fullscreen: t("ui.fullscreen"), exitFullscreen: t("ui.exitFullscreen"), ...labels };
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const sync = () => {
      if (!document.fullscreenElement) setExpanded(false);
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expanded]);

  const toggle = useCallback(() => {
    setExpanded((was) => {
      if (was) {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
        return false;
      }
      void ref.current?.requestFullscreen?.().catch(() => undefined);
      return true;
    });
  }, []);

  const renderBranch = (node: TreeChartNode<T>): ReactNode => (
    <li key={node.id} className="tree-chart-branch">
      <article className="tree-chart-card">{renderNode(node)}</article>
      {node.children?.length ? <ul className="tree-chart-children">{node.children.map(renderBranch)}</ul> : null}
    </li>
  );

  return (
    <div
      ref={ref}
      style={cardWidth ? ({ "--tree-card-w": cardWidth } as CSSProperties) : undefined}
      className={cn(
        "relative overflow-auto border border-border bg-surface-muted p-8",
        expanded ? "fixed inset-0 z-50 rounded-none" : "rounded-[var(--radius-card)]",
        className,
      )}
    >
      {showControls ? (
        <div className="sticky right-0 top-0 z-10 flex justify-end gap-1 print:hidden">
          <Button size="sm" variant="outline" title={l.print} aria-label={l.print} onClick={() => window.print()}>
            <Printer size={14} />
          </Button>
          <Button
            size="sm"
            variant="outline"
            title={expanded ? l.exitFullscreen : l.fullscreen}
            aria-label={expanded ? l.exitFullscreen : l.fullscreen}
            onClick={toggle}
          >
            {expanded ? <ArrowsIn size={14} /> : <ArrowsOut size={14} />}
          </Button>
        </div>
      ) : null}
      <ul className="tree-chart-roots">{roots.map(renderBranch)}</ul>
    </div>
  );
}
