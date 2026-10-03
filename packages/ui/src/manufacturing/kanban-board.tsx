import { useTranslation } from "react-i18next";
import { useState, type ReactNode } from "react";
import { cn } from "@ozwals/utils";

export type KanbanColumn = {
  id: string;
  label: string;
  /** Work-in-progress limit; the header turns red when exceeded. */
  wipLimit?: number;
  tone?: "default" | "info" | "warning" | "success" | "danger";
};

export type KanbanItem = { id: string; columnId: string };

const HEADER_TONE: Record<NonNullable<KanbanColumn["tone"]>, string> = {
  default: "bg-muted-foreground/40",
  info: "bg-info",
  warning: "bg-warning",
  success: "bg-success",
  danger: "bg-danger",
};

/**
 * Columns of cards moved by drag-and-drop — work orders across stages, tickets,
 * sales pipeline. Controlled: `onMove` reports the intent and the caller
 * decides (usually a mutation; the server may refuse). Native HTML5 DnD, no
 * library. Cards are also keyboard-movable through the caller's own actions.
 *
 *   <KanbanBoard columns={stages} items={workOrders}
 *     renderCard={(wo) => <WoCard wo={wo} />}
 *     onMove={(id, to) => move.mutate({ id, status: to })} />
 */
export function KanbanBoard<T extends KanbanItem>({
  columns,
  items,
  renderCard,
  onMove,
  onCardClick,
  canMove,
  emptyLabel,
  className,
}: {
  columns: KanbanColumn[];
  items: T[];
  renderCard: (item: T) => ReactNode;
  onMove?: (itemId: string, toColumnId: string) => void;
  onCardClick?: (item: T) => void;
  /** Return false to forbid a transition (e.g. skipping QC). */
  canMove?: (item: T, toColumnId: string) => boolean;
  emptyLabel?: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const dragged = items.find((i) => i.id === dragId);

  return (
    <div className={cn("flex gap-3 overflow-x-auto pb-2", className)}>
      {columns.map((col) => {
        const cards = items.filter((i) => i.columnId === col.id);
        const over = col.wipLimit !== undefined && cards.length > col.wipLimit;
        const allowed = !dragged || dragged.columnId === col.id || (canMove?.(dragged, col.id) ?? true);
        return (
          <section
            key={col.id}
            aria-label={col.label}
            onDragOver={(e) => {
              if (!dragged || !allowed) return;
              e.preventDefault();
              setOverCol(col.id);
            }}
            onDragLeave={() => setOverCol((c) => (c === col.id ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged && allowed && dragged.columnId !== col.id) onMove?.(dragged.id, col.id);
              setDragId(null);
              setOverCol(null);
            }}
            className={cn(
              "flex w-72 shrink-0 flex-col rounded-[var(--radius-card)] border border-border bg-surface-muted transition-colors",
              overCol === col.id && "border-primary bg-primary/5",
              dragged && !allowed && "opacity-50",
            )}
          >
            <header className="flex items-center gap-2 px-3 py-2.5">
              <span className={cn("size-2 rounded-full", HEADER_TONE[col.tone ?? "default"])} />
              <h3 className="flex-1 text-sm font-semibold">{col.label}</h3>
              <span
                className={cn(
                  "rounded-full bg-surface px-2 py-0.5 text-xs tabular-nums text-muted-foreground",
                  over && "bg-danger/15 font-semibold text-danger",
                )}
                title={col.wipLimit !== undefined ? t("ui.kanban.wipLimit", { n: col.wipLimit }) : undefined}
              >
                {cards.length}
                {col.wipLimit !== undefined ? ` / ${col.wipLimit}` : ""}
              </span>
            </header>
            <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
              {cards.length === 0 ? <p className="py-6 text-center text-xs text-muted-foreground">{emptyLabel ?? t("ui.kanban.empty")}</p> : null}
              {cards.map((item) => (
                <div
                  key={item.id}
                  draggable={!!onMove}
                  onDragStart={(e) => {
                    setDragId(item.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverCol(null);
                  }}
                  role={onCardClick ? "button" : undefined}
                  tabIndex={onCardClick ? 0 : undefined}
                  onClick={onCardClick ? () => onCardClick(item) : undefined}
                  onKeyDown={
                    onCardClick
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onCardClick(item);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    "rounded-[var(--radius-input)] border border-border bg-surface p-3 text-sm shadow-hairline transition-shadow",
                    onMove && "cursor-grab active:cursor-grabbing",
                    onCardClick && "hover:border-primary/40",
                    dragId === item.id && "opacity-40",
                  )}
                >
                  {renderCard(item)}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
