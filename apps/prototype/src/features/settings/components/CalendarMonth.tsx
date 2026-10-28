/** Kalender kerja interaktif untuk Settings — klik hari untuk lihat status, tambah libur / hari masuk. */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CaretLeft, CaretRight, CalendarPlus, Sun, Flag } from "@phosphor-icons/react";
import { Badge, Button } from "@ozwals/ui";
import { DAY_NAMES, dayKind, monthGrid, shiftMonth, toDateString, workDaysInMonth, type DayKind } from "../calendar";
import type { WorkCalendar } from "../settings.api";

const KIND_STYLE: Record<DayKind, string> = {
  workday: "bg-surface border-border",
  extra: "bg-success/12 border-success/50",
  holiday: "bg-danger/10 border-danger/40",
  off: "bg-surface-muted border-border text-muted-foreground",
};

export function CalendarMonth({
  calendar,
  onChange,
  disabled,
}: {
  calendar: WorkCalendar;
  onChange: (next: { holidays: WorkCalendar["holidays"]; extraWorkDays: WorkCalendar["extraWorkDays"] }) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("settings");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [selected, setSelected] = useState(() => new Date().toISOString().slice(0, 10));
  const [view, setView] = useState<"day" | "month" | "year">("month");

  const grid = useMemo(() => monthGrid(month), [month]);
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  const monthName = new Date(Date.UTC(y!, m! - 1, 1)).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const workingDays = workDaysInMonth(calendar, month);

  const holidayOf = (date: string) => calendar.holidays.find((h) => h.date === date);
  const extraOf = (date: string) => calendar.extraWorkDays.find((h) => h.date === date);

  const addHoliday = (date: string, name: string) => {
    const clean = calendar.holidays.filter((h) => h.date !== date);
    onChange({ holidays: [...clean, { date, name }].sort((a, b) => a.date.localeCompare(b.date)), extraWorkDays: calendar.extraWorkDays.filter((h) => h.date !== date) });
  };
  const addExtra = (date: string, name: string) => {
    const clean = calendar.extraWorkDays.filter((h) => h.date !== date);
    onChange({ holidays: calendar.holidays.filter((h) => h.date !== date), extraWorkDays: [...clean, { date, name }].sort((a, b) => a.date.localeCompare(b.date)) });
  };
  const removeDate = (date: string) =>
    onChange({ holidays: calendar.holidays.filter((h) => h.date !== date), extraWorkDays: calendar.extraWorkDays.filter((h) => h.date !== date) });

  const goToday = () => {
    const now = new Date();
    setMonth(now.toISOString().slice(0, 7));
    setYear(now.getFullYear());
    setSelected(now.toISOString().slice(0, 10));
    setView("month");
  };

  return (
    <div className="space-y-4">
      {/* Header: navigasi + pilihan tampilan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button type="button" size="iconSm" variant="ghost" aria-label={t("calendar.prevMonth")} onClick={() => setMonth(shiftMonth(month, -1))}>
            <CaretLeft />
          </Button>
          <span className="min-w-40 text-center text-sm font-semibold capitalize">{monthName}</span>
          <Button type="button" size="iconSm" variant="ghost" aria-label={t("calendar.nextMonth")} onClick={() => setMonth(shiftMonth(month, 1))}>
            <CaretRight />
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={goToday}>
            {t("calendar.thisMonth")}
          </Button>
        </div>
        <div className="inline-flex rounded-[var(--radius-button)] bg-surface-muted p-1">
          {(["day", "month", "year"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`h-8 rounded-[calc(var(--radius-button)-2px)] px-3 text-xs font-medium transition-colors ${view === v ? "bg-primary text-primary-foreground shadow-raised-strong" : "text-muted-foreground hover:bg-interactive-hover"}`}
            >
              {t(`calendar.view.${v}`)}
            </button>
          ))}
        </div>
      </div>

      {view === "year" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 12 }, (_, i) => {
            const key = `${year}-${String(i + 1).padStart(2, "0")}`;
            const wd = workDaysInMonth(calendar, key);
            const hols = calendar.holidays.filter((h) => h.date.startsWith(key)).length;
            const extras = calendar.extraWorkDays.filter((h) => h.date.startsWith(key)).length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMonth(key);
                  setView("month");
                }}
                className="rounded-[var(--radius-card)] border border-border bg-surface p-3 text-left transition-colors hover:border-primary/50 hover:bg-interactive-hover"
              >
                <p className="text-sm font-semibold capitalize">{new Date(Date.UTC(year, i, 1)).toLocaleDateString(undefined, { month: "long" })}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("calendar.workingDays", { count: wd })}</p>
                <div className="mt-2 flex gap-1.5">
                  {hols ? <Badge variant="danger" size="compact">{t("calendar.holidayCount")} {hols}</Badge> : null}
                  {extras ? <Badge variant="success" size="compact">{t("calendar.extraCount")} {extras}</Badge> : null}
                </div>
              </button>
            );
          })}
        </div>
      ) : view === "day" ? (
        <DayDetail
          calendar={calendar}
          selected={selected}
          onSelect={setSelected}
          onHoliday={(name) => addHoliday(selected, name)}
          onExtra={(name) => addExtra(selected, name)}
          onRemove={() => removeDate(selected)}
          disabled={disabled}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Legend className="bg-surface border-border" label={t("calendar.legend.workday")} />
            <Legend className="bg-success/40 border-success" label={t("calendar.legend.extra")} />
            <Legend className="bg-danger/30 border-danger" label={t("calendar.legend.holiday")} />
            <Legend className="bg-surface-muted border-border" label={t("calendar.legend.off")} />
            <Badge variant="info">{t("calendar.workingDays", { count: workingDays })}</Badge>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <div key={d} className="pb-1 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {DAY_NAMES[d]}
              </div>
            ))}
            {grid.map((date, i) => {
              if (!date) return <div key={`empty-${i}`} />;
              const kind = dayKind(calendar, date);
              const day = Number(date.slice(8, 10));
              const holiday = holidayOf(date);
              const extra = extraOf(date);
              const isToday = date === new Date().toISOString().slice(0, 10);
              return (
                <button
                  key={date}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setSelected(date);
                    setView("day");
                  }}
                  title={holiday?.name ?? extra?.name ?? t(`calendar.kind.${kind}`)}
                  className={`relative h-16 rounded-[var(--radius-sm)] border p-1.5 text-left text-sm transition-colors hover:border-primary/50 disabled:cursor-default ${KIND_STYLE[kind]} ${selected === date ? "ring-2 ring-primary/40" : ""}`}
                >
                  <span className={`inline-flex size-6 items-center justify-center rounded-full tabular-nums ${isToday ? "bg-primary text-primary-foreground" : ""}`}>{day}</span>
                  {holiday || extra ? <span className="mt-0.5 block truncate text-[10px] leading-tight">{(holiday ?? extra)!.name}</span> : null}
                </button>
              );
            })}
          </div>
        </>
      )}

      <SelectedDayBar calendar={calendar} selected={selected} onRemove={() => removeDate(selected)} disabled={disabled} />

      {/* Formulir tambah: selalu terlihat, tidak perlu scroll kalender */}
      <div className="grid gap-4 lg:grid-cols-2">
        <DateForm
          title={t("calendar.addHolidayTitle")}
          hint={t("calendar.addHolidayHint")}
          icon={<Flag />}
          defaultDate={selected || toDateString(year, m ?? 1, 1)}
          years={[year - 1, year, year + 1, year + 2]}
          onYearChange={setYear}
          submitLabel={t("calendar.addHoliday")}
          disabled={disabled}
          onSubmit={(date, name) => {
            addHoliday(date, name);
            setSelected(date);
          }}
        />
        <DateForm
          title={t("calendar.addExtraTitle")}
          hint={t("calendar.addExtraHint")}
          icon={<Sun />}
          defaultDate={selected || toDateString(year, m ?? 1, 1)}
          years={[year - 1, year, year + 1, year + 2]}
          onYearChange={setYear}
          submitLabel={t("calendar.addExtra")}
          disabled={disabled}
          onSubmit={(date, name) => {
            addExtra(date, name);
            setSelected(date);
          }}
        />
      </div>

      {/* Daftar tanggal khusus bulan ini */}
      <div className="grid gap-4 lg:grid-cols-2">
        <DateList
          title={t("calendar.holidaysTitle")}
          empty={t("calendar.noHolidays")}
          items={calendar.holidays}
          tone="danger"
          disabled={disabled}
          onRemove={removeDate}
          dayCount={daysInMonth}
        />
        <DateList
          title={t("calendar.extraTitle")}
          empty={t("calendar.noExtra")}
          items={calendar.extraWorkDays}
          tone="success"
          disabled={disabled}
          onRemove={removeDate}
          dayCount={daysInMonth}
        />
      </div>
    </div>
  );
}

function SelectedDayBar({ calendar, selected, onRemove, disabled }: { calendar: WorkCalendar; selected: string; onRemove: () => void; disabled?: boolean }) {
  const { t } = useTranslation("settings");
  const holiday = calendar.holidays.find((h) => h.date === selected);
  const extra = calendar.extraWorkDays.find((h) => h.date === selected);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-card)] border border-border bg-surface-muted/50 px-3 py-2 text-sm">
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-medium tabular-nums">{selected}</span>
        <Badge variant={dayKind(calendar, selected) === "holiday" ? "danger" : dayKind(calendar, selected) === "extra" ? "success" : dayKind(calendar, selected) === "workday" ? "info" : "neutral"}>
          {t(`calendar.kind.${dayKind(calendar, selected)}`)}
        </Badge>
        {holiday ? <span className="text-muted-foreground">{holiday.name}</span> : null}
        {extra ? <span className="text-muted-foreground">{extra.name}</span> : null}
      </span>
      {holiday || extra ? (
        <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={onRemove}>
          {t("calendar.removeDay")}
        </Button>
      ) : null}
    </div>
  );
}

function DayDetail({
  calendar,
  selected,
  onSelect,
  onHoliday,
  onExtra,
  onRemove,
  disabled,
}: {
  calendar: WorkCalendar;
  selected: string;
  onSelect: (date: string) => void;
  onHoliday: (name: string) => void;
  onExtra: (name: string) => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("settings");
  const [name, setName] = useState("");
  const kind = dayKind(calendar, selected);
  const holiday = calendar.holidays.find((h) => h.date === selected);
  const extra = calendar.extraWorkDays.find((h) => h.date === selected);
  const base = new Date(`${selected}T00:00:00`);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base.getTime() + (i - 3) * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const pretty = base.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1">
        {week.map((date) => {
          const k = dayKind(calendar, date);
          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(date)}
              className={`rounded-[var(--radius-sm)] border p-2 text-center text-xs transition-colors hover:border-primary/50 ${KIND_STYLE[k]} ${date === selected ? "ring-2 ring-primary/40" : ""}`}
            >
              <span className="block text-[10px] uppercase text-muted-foreground">{DAY_NAMES[new Date(`${date}T00:00:00`).getDay()]}</span>
              <span className="text-sm font-semibold tabular-nums">{date.slice(8)}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
        <p className="text-sm font-semibold capitalize">{pretty}</p>
        <p className="mt-1 text-sm">
          <Badge variant={kind === "holiday" ? "danger" : kind === "extra" ? "success" : kind === "workday" ? "info" : "neutral"}>
            {t(`calendar.kind.${kind}`)}
          </Badge>
          {holiday ? <span className="ml-2 text-muted-foreground">{holiday.name}</span> : null}
          {extra ? <span className="ml-2 text-muted-foreground">{extra.name}</span> : null}
        </p>

        {holiday || extra ? (
          <Button type="button" size="sm" variant="outline" className="mt-3" disabled={disabled} onClick={onRemove}>
            {t("calendar.removeDay")}
          </Button>
        ) : (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-48 flex-1">
              <span className="mb-1 block text-xs text-muted-foreground">{t("calendar.descriptionLabel")}</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("calendar.descriptionPlaceholder")}
                disabled={disabled}
                className="h-[var(--control-h-sm)] w-full rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
              />
            </label>
            <Button type="button" size="sm" variant="outline" disabled={!name.trim() || disabled} onClick={() => { onHoliday(name.trim()); setName(""); }}>
              {t("calendar.addHoliday")}
            </Button>
            <Button type="button" size="sm" disabled={!name.trim() || disabled} onClick={() => { onExtra(name.trim()); setName(""); }}>
              {t("calendar.addExtra")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function DateForm({
  title,
  hint,
  icon,
  defaultDate,
  years,
  onYearChange,
  submitLabel,
  disabled,
  onSubmit,
}: {
  title: string;
  hint: string;
  icon: React.ReactNode;
  defaultDate: string;
  years: number[];
  onYearChange: (year: number) => void;
  submitLabel: string;
  disabled?: boolean;
  onSubmit: (date: string, name: string) => void;
}) {
  const { t } = useTranslation("settings");
  const parts = defaultDate.split("-").map(Number);
  const [day, setDay] = useState(parts[2] ?? 1);
  const [month, setMonth] = useState(parts[1] ?? 1);
  const [year, setYear] = useState(parts[0] ?? new Date().getFullYear());
  const [name, setName] = useState("");
  const date = toDateString(year, month, day);
  const valid = !!date && name.trim().length > 0;

  const selectClass = "h-[var(--control-h-sm)] w-full rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

  return (
    <div data-testid="date-form" className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
      <div className="mb-1 flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-[var(--radius-button)] bg-primary/10 text-primary">{icon}</span>
        <p className="text-sm font-semibold">{title}</p>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{hint}</p>
      <div className="grid grid-cols-3 gap-2">
        <label className="block">
          <span className="mb-1 block text-xs text-muted-foreground">{t("calendar.day")}</span>
          <select aria-label={t("calendar.day")} className={selectClass} value={day} onChange={(e) => setDay(Number(e.target.value))} disabled={disabled}>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted-foreground">{t("calendar.monthLabel")}</span>
          <select aria-label={t("calendar.monthLabel")} className={selectClass} value={month} onChange={(e) => setMonth(Number(e.target.value))} disabled={disabled}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((mm) => (
              <option key={mm} value={mm}>{new Date(Date.UTC(2020, mm - 1, 1)).toLocaleDateString(undefined, { month: "long" })}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted-foreground">{t("calendar.year")}</span>
          <select
            aria-label={t("calendar.year")}
            className={selectClass}
            value={year}
            onChange={(e) => {
              const next = Number(e.target.value);
              setYear(next);
              onYearChange(next);
            }}
            disabled={disabled}
          >
            {years.map((yy) => (
              <option key={yy} value={yy}>{yy}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-2 block">
        <span className="mb-1 block text-xs text-muted-foreground">{t("calendar.descriptionLabel")}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("calendar.descriptionPlaceholder")}
          disabled={disabled}
          className="h-[var(--control-h-sm)] w-full rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
        />
      </label>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground tabular-nums">{date || "—"}</span>
        <Button
          type="button"
          size="sm"
          disabled={!valid || disabled}
          onClick={() => {
            onSubmit(date, name.trim());
            setName("");
          }}
        >
          <CalendarPlus /> {submitLabel}
        </Button>
      </div>
    </div>
  );
}

function DateList({
  title,
  empty,
  items,
  tone,
  disabled,
  onRemove,
  dayCount,
}: {
  title: string;
  empty: string;
  items: { date: string; name: string }[];
  tone: "danger" | "success";
  disabled?: boolean;
  onRemove: (date: string) => void;
  dayCount: number;
}) {
  const { t } = useTranslation("settings");
  const shown = items.slice(0, dayCount === 0 ? 6 : 12);
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
      <p className="mb-2 text-sm font-semibold">{title}</p>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {shown.map((item) => (
            <li key={item.date} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <Badge variant={tone === "danger" ? "danger" : "success"} size="compact">{item.date.slice(5)}</Badge>
                <span className="truncate">{item.name}</span>
              </span>
              <Button type="button" size="icon-xs" variant="ghost" aria-label={t("calendar.removeDay")} disabled={disabled} onClick={() => onRemove(item.date)}>
                <span aria-hidden>×</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <span className={`inline-block size-3 rounded border ${className}`} />
      {label}
    </span>
  );
}
