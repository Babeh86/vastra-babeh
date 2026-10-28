/**
 * @floorplan P-06 — Analytical report: a measure over a dimension.
 * @reference /design/floorplans/analytical-report
 *
 * PPIC — Jadwal produksi. Tiga cara membaca rencana yang sama:
 *   1. Kalender mingguan per work center (klik operasi → tracking WO).
 *   2. Diagram alur kerja — timeline per WO dengan ikon operasi & panah antar tahap.
 *   3. Beban mesin — kartu grafis (meter kapasitas per workstation).
 * Semua baris dan kartu dapat diklik.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, CalendarBlank, ChartBar, Circle, FlowArrow, Gauge, GitBranch, Lightning,
  PaintBrush, Robot, Scissors, Stack, Wrench,
} from "@phosphor-icons/react";
import { Badge, Button, CalendarView, PageShell, type CalendarEvent } from "@ozwals/ui";
import { useFormatters } from "@ozwals/utils";
import { useSchedule, useScheduleTasks, type MachineLoad, type ScheduleTask } from "../ppic.api";

type Tab = "timeline" | "calendar" | "machines";

/** Ikon per jenis operasi — dikenali dari nama operasi di routing. */
function opIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes("cut") || n.includes("potong")) return Scissors;
  if (n.includes("weld") || n.includes("las")) return Lightning;
  if (n.includes("bend") || n.includes("tekuk")) return GitBranch;
  if (n.includes("machin") || n.includes("bubut") || n.includes("mill")) return Robot;
  if (n.includes("finish") || n.includes("coating") || n.includes("cat")) return PaintBrush;
  if (n.includes("assembl") || n.includes("pack") || n.includes("rakit")) return Stack;
  if (n.includes("qc") || n.includes("inspeksi")) return Gauge;
  return Wrench;
}

const STATUS_STYLE: Record<ScheduleTask["status"], { chip: string; bar: string; dot: string }> = {
  done: { chip: "bg-success/15 text-success-on-tint", bar: "bg-success", dot: "text-success" },
  running: { chip: "bg-primary/12 text-primary", bar: "bg-primary", dot: "text-primary" },
  paused: { chip: "bg-warning/20 text-warning-on-tint", bar: "bg-warning", dot: "text-warning" },
  pending: { chip: "bg-muted text-muted-foreground", bar: "bg-muted-foreground/40", dot: "text-muted-foreground" },
  none: { chip: "bg-muted text-muted-foreground", bar: "bg-muted-foreground/30", dot: "text-muted-foreground" },
};

const MACHINE_TONE = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5", "bg-chart-6"];

export function PpicSchedulePage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const { formatDate } = useFormatters();
  const [tab, setTab] = useState<Tab>("timeline");
  const [date, setDate] = useState(() => new Date());
  const tasksQuery = useScheduleTasks();
  const loadQuery = useSchedule();
  const tasks = useMemo(() => tasksQuery.data?.tasks ?? [], [tasksQuery.data]);
  const machines = useMemo(() => loadQuery.data?.machines ?? [], [loadQuery.data]);
  const calendar = loadQuery.data?.calendar;

  const grouped = useMemo(() => {
    const byWo = new Map<string, ScheduleTask[]>();
    for (const task of tasks) {
      const list = byWo.get(task.woId) ?? [];
      list.push(task);
      byWo.set(task.woId, list);
    }
    return [...byWo.entries()]
      .map(([woId, ops]) => {
        const sorted = ops.slice().sort((a, b) => a.seq - b.seq);
        return {
          woId,
          ops: sorted,
          number: sorted[0]!.woNumber,
          order: sorted[0]!.orderNumber,
          customer: sorted[0]!.customerName,
          sub: sorted[0]!.subAssembly,
          start: new Date(sorted[0]!.start).getTime(),
          end: new Date(sorted[sorted.length - 1]!.end).getTime(),
        };
      })
      .sort((a, b) => a.start - b.start);
  }, [tasks]);

  const resources = useMemo(() => {
    const seen = new Map<string, string>();
    for (const task of tasks) if (!seen.has(task.machineId)) seen.set(task.machineId, task.machineName);
    return [...seen].map(([id, title]) => ({ id, title }));
  }, [tasks]);

  const events = useMemo<CalendarEvent[]>(
    () =>
      tasks.map((task) => ({
        id: `${task.woId}:${task.seq}`,
        title: `${task.woNumber} · ${task.opName}`,
        start: new Date(task.start),
        end: new Date(task.end),
        resourceId: task.machineId,
        tone: task.status === "done" ? "success" : task.status === "running" ? "default" : task.status === "paused" ? "warning" : "danger",
      })),
    [tasks],
  );

  const running = tasks.filter((x) => x.status === "running").length;
  const done = tasks.filter((x) => x.status === "done").length;
  const overloaded = machines.filter((m) => m.overload).length;

  return (
    <PageShell
      title={t("schedule.title")}
      cards={[
        { label: t("schedule.cards.woPlanned"), value: String(grouped.length), icon: Stack, onClick: () => setTab("timeline"), active: tab === "timeline" },
        { label: t("schedule.cards.running"), value: String(running), icon: FlowArrow, tone: "success", onClick: () => setTab("timeline"), active: tab === "timeline" },
        { label: t("schedule.cards.done"), value: `${done}/${tasks.length}`, icon: Circle, tone: "info", onClick: () => setTab("calendar"), active: tab === "calendar" },
        { label: t("schedule.cards.overloaded"), value: String(overloaded), icon: Gauge, tone: overloaded ? "danger" : "success", onClick: () => setTab("machines"), active: tab === "machines" },
      ]}
      tabs={[
        { id: "timeline", label: t("schedule.tabs.flow"), count: grouped.length },
        { id: "calendar", label: t("schedule.tabs.calendar") },
        { id: "machines", label: t("schedule.tabs.load"), count: machines.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
    >
      {tab === "timeline" ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("schedule.flowHint")}</p>
          {grouped.length === 0 ? (
            <EmptyHint text={t("schedule.empty")} />
          ) : (
            grouped.map((row) => (
              <article
                key={row.woId}
                className="group rounded-[var(--radius-card)] border border-border bg-surface p-4 transition-shadow hover:shadow-raised"
              >
                <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <button type="button" className="text-left" onClick={() => navigate(`/ppic/work-orders/${row.woId}`)}>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{row.number}</span>
                      <Badge variant="neutral" size="compact">{row.order}</Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {row.sub} · {row.customer}
                    </p>
                  </button>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarBlank />
                    {formatDate(new Date(row.start).toISOString())} → {formatDate(new Date(row.end).toISOString())}
                    <Button size="sm" variant="ghost" onClick={() => navigate(`/ppic/work-orders/${row.woId}`)}>
                      {t("schedule.openTracking")} <ArrowRight />
                    </Button>
                  </div>
                </header>

                {/* Timeline proses: kartu operasi + panah antar tahap. */}
                <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
                  {row.ops.map((op, i) => {
                    const Glyph = opIcon(op.opName);
                    const style = STATUS_STYLE[op.status];
                    return (
                      <div key={op.seq} className="flex items-stretch gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/ppic/work-orders/${row.woId}`)}
                          title={`${op.opName} · ${op.machineName} · ${op.hours.toFixed(1)} h`}
                          className="min-w-[168px] rounded-[var(--radius-card)] border border-border bg-surface p-3 text-left transition-colors hover:border-primary/60 hover:bg-interactive-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                        >
                          <div className="flex items-center gap-2">
                            <span className={`grid size-8 shrink-0 place-items-center rounded-[var(--radius-button)] ${style.chip}`}>
                              <Glyph size={17} weight="duotone" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium">{op.opName}</span>
                              <span className="block truncate text-xs text-muted-foreground">{op.machineName}</span>
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                            <span>{op.hours.toFixed(1)} {t("schedule.hours")}</span>
                            <span className={`inline-flex items-center gap-1 ${style.dot}`}>
                              <Circle size={8} weight="fill" />
                              {t(`tracking.opStatus.${op.status === "none" ? "pending" : op.status}`)}
                            </span>
                          </div>
                          <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className={`h-full rounded-full ${style.bar}`}
                              style={{ width: `${op.status === "done" ? 100 : op.status === "running" ? 55 : op.status === "paused" ? 35 : 0}%` }}
                            />
                          </div>
                        </button>
                        {i < row.ops.length - 1 ? (
                          <span aria-hidden className="flex shrink-0 items-center px-0.5 text-muted-foreground">
                            <ArrowRight size={16} />
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </article>
            ))
          )}
        </div>
      ) : tab === "calendar" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <Legend className="bg-primary" label={t("schedule.legend.running")} />
            <Legend className="bg-success" label={t("schedule.legend.done")} />
            <Legend className="bg-warning" label={t("schedule.legend.paused")} />
            <Legend className="bg-danger" label={t("schedule.legend.pending")} />
          </div>
          <CalendarView
            events={events}
            resources={resources}
            view="week"
            date={date}
            onDateChange={setDate}
            height={640}
            dayStartHour={7}
            dayEndHour={19}
            onSelectEvent={(id) => navigate(`/ppic/work-orders/${id.split(":")[0]}`)}
            labels={{ today: t("schedule.cal.today"), previous: t("schedule.cal.previous"), next: t("schedule.cal.next"), week: t("schedule.cal.week"), day: t("schedule.cal.day"), agenda: t("schedule.cal.agenda"), month: t("schedule.cal.month"), empty: t("schedule.cal.empty"), more: t("schedule.cal.more") }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("schedule.machineHint")}</p>
          {calendar ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <WorkDayStat label={t("schedule.calendarInfo.effective")} value={`${calendar.effectiveHoursPerDay.toFixed(1)} ${t("schedule.hours")}`} />
              <WorkDayStat label={t("schedule.calendarInfo.workDays")} value={String(calendar.workDaysInMonth)} />
              <WorkDayStat label={t("schedule.calendarInfo.shift")} value={`${calendar.shiftsPerDay} A� ${calendar.shiftHours} ${t("schedule.hours")}`} />
              <WorkDayStat label={t("schedule.calendarInfo.break")} value={`${calendar.breakMinutesPerShift} ${t("schedule.minutes")}`} />
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {machines.map((m, i) => (
              <MachineCard key={m.id} machine={m} tone={MACHINE_TONE[i % MACHINE_TONE.length]!} onClick={() => setTab("timeline")} />
            ))}
          </div>
          {!machines.length ? <EmptyHint text={t("schedule.empty")} /> : null}
        </div>
      )}
    </PageShell>
  );
}

function MachineCard({ machine, tone, onClick }: { machine: MachineLoad; tone: string; onClick: () => void }) {
  const { t } = useTranslation("ppic");
  const load = Number(machine.loadPct);
  const rings = Math.min(4, Math.ceil(load / 25));
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[var(--radius-card)] border border-border bg-surface p-4 text-left transition-shadow hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`grid size-9 place-items-center rounded-[var(--radius-button)] text-primary-foreground ${tone}`}>
            <Gauge size={18} weight="duotone" />
          </span>
          <div>
            <p className="text-sm font-medium leading-tight">{machine.name}</p>
            <p className="text-xs text-muted-foreground">
              {machine.loadHours} / {machine.capacityHours} {t("schedule.hours")}
            </p>
          </div>
        </div>
        <Badge variant={machine.overload ? "danger" : load >= 80 ? "warning" : "success"}>{machine.loadPct}%</Badge>
      </div>

      {/* Grafis: batang bertingkat, satu blok per 25%. */}
      <div className="mt-3 flex items-end gap-1">
        {[0, 1, 2, 3].map((seg) => {
          const filled = seg < rings;
          const segPct = Math.max(0, Math.min(25, load - seg * 25)) * 4;
          return (
            <span key={seg} className="h-8 flex-1 overflow-hidden rounded-[var(--radius-sm)] bg-surface-muted">
              <span
                className={`block w-full ${machine.overload ? "bg-danger" : load >= 80 ? "bg-warning" : "bg-success"}`}
                style={{ height: `${filled ? Math.max(12, segPct) : 0}%`, marginTop: "auto" }}
              />
            </span>
          );
        })}
      </div>
      <p className={`mt-2 text-xs ${machine.overload ? "text-danger" : load >= 80 ? "text-warning-on-tint" : "text-success-on-tint"}`}>
        {machine.overload ? t("schedule.overloaded") : load < 60 ? t("schedule.underused") : t("schedule.healthy")}
      </p>
    </button>
  );
}

function WorkDayStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block size-2.5 rounded-full ${className}`} />
      {label}
    </span>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <div className="grid place-items-center rounded-[var(--radius-card)] border border-dashed border-border px-6 py-12 text-sm text-muted-foreground">
      <ChartBar size={28} className="mb-2 opacity-60" />
      {text}
    </div>
  );
}
