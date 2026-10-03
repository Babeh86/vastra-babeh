import { useEffect, useRef, useState } from "react";
import { cn } from "@ozwals/utils";
import { Text } from "../typography";

/**
 * Work placed on a timeline (`C-Scheduler`).
 *
 * A thin, descriptor-driven wrapper over `dhtmlx-gantt`. Three things about
 * that library decide the shape of this file:
 *
 * - **It is imperative and owns its own DOM.** It is not a React component and
 *   pretending otherwise is how you get a chart that re-renders itself to
 *   death. So React owns one empty `div` and hands it over; everything after
 *   that is an effect.
 * - **It is ~630 KB of JS and ~143 KB of CSS.** It is dynamically imported, so
 *   nothing that never opens a scheduler pays for it. That is also why this
 *   component has a real loading state rather than a flash of empty box.
 * - **Its stylesheet needs a re-theme applied after it loads**, not a fork of
 *   it — a forked vendor stylesheet is a file nobody dares upgrade.
 *
 * What the caller hands over is a **descriptor**: tasks, links, and the scale.
 * No product type reaches the library, which is what keeps this replaceable if
 * the dependency ever needs to move.
 */

export type SchedulerTask = {
  id: string;
  /** What the reader calls it. */
  text: string;
  /** A work date, `YYYY-MM-DD` — the day itself, never an instant. */
  start: string;
  /** Whole days. A zero-duration task is a milestone. */
  days: number;
  /** 0–1. Omit where progress is not tracked rather than sending 0. */
  progress?: number;
  /** Groups children under it. */
  parent?: string;
  /** Who or what it is on — a line, a machine, a person. */
  resource?: string;
};

export type SchedulerLink = {
  id: string;
  from: string;
  to: string;
  /** `finish-to-start` is the ordinary case and the only one most plans need. */
  type?: "finish-to-start" | "start-to-start" | "finish-to-finish";
};

export type SchedulerScale = "day" | "week" | "month";

/** The slice of the library the teardown needs. */
type GanttInstance = {
  clearAll: () => void;
  detachEvent: (id: string) => void;
};

const LINK_TYPE: Record<NonNullable<SchedulerLink["type"]>, string> = {
  "finish-to-start": "0",
  "start-to-start": "1",
  "finish-to-finish": "2",
};

export function Scheduler({
  tasks,
  links = [],
  scale = "week",
  height = 420,
  /** Column headers, so the caller names its own columns. */
  columns,
  onTaskClick,
  emptyLabel,
  loadingLabel,
  className,
}: {
  tasks: SchedulerTask[];
  links?: SchedulerLink[];
  scale?: SchedulerScale;
  height?: number;
  columns: { task: string; start: string; days: string; resource?: string };
  onTaskClick?: (id: string) => void;
  emptyLabel: string;
  loadingLabel: string;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  /**
   * The library, once it has arrived. Held so the cleanup can reach it: the
   * import lives inside the effect's async body and the teardown runs outside
   * it.
   */
  const ganttRef = useRef<GanttInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (tasks.length === 0) return;
    let cancelled = false;
    let clickHandler: string | null = null;

    async function mount() {
      try {
        // Dynamic, so nothing that never opens a scheduler pays 630 KB for it.
        const [{ gantt }] = await Promise.all([
          import("dhtmlx-gantt"),
          import("dhtmlx-gantt/codebase/dhtmlxgantt.css"),
        ]);
        if (cancelled || !hostRef.current) return;

        gantt.config.date_format = "%Y-%m-%d";
        gantt.config.readonly = true;
        gantt.config.drag_progress = false;
        gantt.config.row_height = 34;
        // Open, always. A plan whose operations are collapsed behind a
        // disclosure triangle is a plan somebody has to click to read, and the
        // relationships — the entire reason this is not a table — are in the
        // children.
        gantt.config.open_tree_initially = true;
        gantt.config.scale_height = 48;
        gantt.config.columns = [
          { name: "text", label: columns.task, tree: true, width: 220 },
          { name: "start_date", label: columns.start, align: "center", width: 100 },
          { name: "duration", label: columns.days, align: "center", width: 60 },
          ...(columns.resource
            ? [{ name: "resource", label: columns.resource, align: "left", width: 110 }]
            : []),
        ];
        // The **bottom** row is what sets column width, so that is the row
        // that has to match the name on the button. Each scale used to name
        // the row above the one it drew — "Weeks" gave day columns, "Months"
        // gave weeks — which is invisible over eighteen days and wrong over
        // ten, where "Weeks" and "Days" became the same picture.
        gantt.config.scales =
          scale === "day"
            ? [
                { unit: "month", step: 1, format: "%F %Y" },
                { unit: "day", step: 1, format: "%j" },
              ]
            : scale === "month"
              ? [
                  { unit: "year", step: 1, format: "%Y" },
                  { unit: "month", step: 1, format: "%F" },
                ]
              : [
                  // Short month: at week columns a month is four cells wide,
                  // and "September 2026" is clipped to "mber 2026" there.
                  { unit: "month", step: 1, format: "%M %Y" },
                  { unit: "week", step: 1, format: "w%W" },
                ];

        gantt.init(hostRef.current);
        gantt.clearAll();
        // The library's own types insist `start_date` is a `Date` on `Task`,
        // while `parse` also accepts the serialized string form its
        // `date_format` describes. Both are true; the union does not say so.
        gantt.parse({
          data: tasks.map((task) => ({
            id: task.id,
            text: task.text,
            start_date: task.start,
            duration: task.days,
            progress: task.progress ?? 0,
            parent: task.parent ?? 0,
            resource: task.resource ?? "",
            // A zero-duration task is a milestone, which is the library's own
            // idea of one — not a bar of width zero.
            type: task.days === 0 ? gantt.config.types.milestone : gantt.config.types.task,
          })),
          links: links.map((link) => ({
            id: link.id,
            source: link.from,
            target: link.to,
            type: LINK_TYPE[link.type ?? "finish-to-start"],
          })),
        } as Parameters<typeof gantt.parse>[0]);

        if (onTaskClick) {
          // Kept, so the next run can detach it. Without that the handlers
          // stack up and one click fires the callback once per scale the
          // reader has looked at.
          clickHandler = gantt.attachEvent("onTaskClick", (id: string) => {
            onTaskClick(String(id));
            return true;
          }) as string;
        }

        ganttRef.current = gantt as unknown as GanttInstance;
        setReady(true);
      } catch {
        // A chart that cannot load says so. A permanently empty box does not.
        if (!cancelled) setFailed(true);
      }
    }

    void mount();
    return () => {
      cancelled = true;
      // `destructor()` is what this used to call, and it is why changing the
      // scale left an empty box: the import is a **singleton**, so destroying
      // it makes the next `init` throw. Detach and clear instead — React
      // removes the host node, and the library's DOM goes with it.
      const gantt = ganttRef.current;
      if (!gantt) return;
      if (clickHandler !== null) gantt.detachEvent(clickHandler);
      gantt.clearAll();
    };
  }, [tasks, links, scale, columns, onTaskClick]);

  if (tasks.length === 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-border bg-surface px-4 py-8 text-center">
        <Text className="text-sm text-muted-foreground">{emptyLabel}</Text>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface",
        className,
      )}
      data-component="scheduler"
    >
      {!ready ? (
        <div
          className="absolute inset-0 z-raised flex items-center justify-center bg-surface"
          aria-live="polite"
        >
          <Text className="text-sm text-muted-foreground">
            {failed ? emptyLabel : loadingLabel}
          </Text>
        </div>
      ) : null}
      <div ref={hostRef} style={{ height }} className="gantt-host w-full" />
    </div>
  );
}
