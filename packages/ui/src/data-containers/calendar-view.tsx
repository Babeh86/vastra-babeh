import { useMemo } from "react";
import { Calendar, dateFnsLocalizer, type View } from "react-big-calendar";
// Imported here rather than at an app entry point so it lands in this
// component's chunk. Consumers that re-theme the calendar should apply their
// token overrides after this sheet loads.
import "react-big-calendar/lib/css/react-big-calendar.css";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enUS } from "date-fns/locale";
import { cn } from "@ozwals/utils";

/**
 * Dated events across resources (`C-Calendar`).
 *
 * A wrapper over `react-big-calendar`, which unlike the Gantt is React-native
 * and light — so this file is thinner, and the work is in the descriptor:
 * events arrive as `{ id, title, start, end, resourceId, tone }`; no product
 * type reaches the library. That is what keeps this replaceable if the
 * dependency ever needs to change.
 *
 * **Resource columns are the reason this library was chosen.** They are in the
 * MIT core here; every comparable option puts them behind a paid plugin, and a
 * planning calendar without them is a month view — which is a different, much
 * less useful thing.
 *
 * Times are **instants**, and the caller passes them already resolved to the
 * relevant timezone. The calendar draws what it is given; it does not decide
 * what time it is.
 */

export type CalendarEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  /** Which column it belongs to, when the calendar has resources. */
  resourceId?: string;
  /** Carried onto the event as a class for a consumer stylesheet to colour. */
  tone?: "default" | "success" | "warning" | "danger";
};

export type CalendarResource = { id: string; title: string };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  // The library needs *a* locale object; callers still own their own
  // formatting and supply every visible string via `labels`.
  locales: { "en-US": enUS },
});

export function CalendarView({
  events,
  resources,
  view = "week",
  onViewChange,
  date,
  onDateChange,
  onSelectEvent,
  height = 560,
  /** The working day. A calendar that opens at midnight opens on nothing. */
  dayStartHour = 6,
  dayEndHour = 20,
  labels,
  className,
}: {
  events: CalendarEvent[];
  /** Columns. Omit for an ordinary month/week calendar. */
  resources?: CalendarResource[];
  view?: View;
  onViewChange?: (view: View) => void;
  date: Date;
  onDateChange?: (date: Date) => void;
  onSelectEvent?: (id: string) => void;
  height?: number;
  dayStartHour?: number;
  dayEndHour?: number;
  labels?: Partial<Record<CalendarLabel, string>>;
  className?: string;
}) {
  // Built inside the memo: spreading the defaults outside it makes a new
  // object every render, which makes the memo a memo of nothing and the
  // calendar re-render on every keystroke elsewhere on the page.
  const messages = useMemo(() => {
    const text = { ...DEFAULT_LABELS, ...labels };
    return {
      today: text.today,
      previous: text.previous,
      next: text.next,
      month: text.month,
      week: text.week,
      day: text.day,
      agenda: text.agenda,
      noEventsInRange: text.empty,
      showMore: (count: number) => text.more.replace("{count}", String(count)),
    };
  }, [labels]);

  return (
    <div
      className={cn(
        "calendar-host overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface",
        className,
      )}
      data-component="calendar"
      style={{ height }}
    >
      <Calendar
        localizer={localizer}
        // A day view that opens at midnight opens on eight hours of nothing,
        // and the reader scrolls before they can read anything.
        min={new Date(1970, 0, 1, dayStartHour, 0)}
        max={new Date(1970, 0, 1, dayEndHour, 0)}
        scrollToTime={new Date(1970, 0, 1, dayStartHour, 0)}
        // 24-hour, because this is an operational calendar and "2" that could
        // be either is a delivery somebody misses.
        formats={{
          timeGutterFormat: "HH:mm",
          eventTimeRangeFormat: ({ start, end }: { start: Date; end: Date }) =>
            `${format(start, "HH:mm")} – ${format(end, "HH:mm")}`,
          agendaTimeRangeFormat: ({ start, end }: { start: Date; end: Date }) =>
            `${format(start, "HH:mm")} – ${format(end, "HH:mm")}`,
        }}
        events={events}
        startAccessor="start"
        endAccessor="end"
        titleAccessor="title"
        resources={resources}
        resourceIdAccessor="id"
        resourceTitleAccessor="title"
        view={view}
        onView={onViewChange}
        date={date}
        onNavigate={onDateChange}
        views={resources ? ["day", "week"] : ["month", "week", "day", "agenda"]}
        messages={messages}
        popup
        onSelectEvent={(event: CalendarEvent) => onSelectEvent?.(event.id)}
        eventPropGetter={(event: CalendarEvent) => ({
          // The library only lets a class or a style through, so tone travels
          // as a class and a consumer stylesheet colours it from tokens — the
          // component still carries no palette of its own.
          className: `cal-tone-${event.tone ?? "default"}`,
        })}
        style={{ height: "100%" }}
      />
    </div>
  );
}

type CalendarLabel =
  "agenda" | "day" | "empty" | "month" | "more" | "next" | "previous" | "today" | "week";

const DEFAULT_LABELS: Record<CalendarLabel, string> = {
  agenda: "Agenda",
  day: "Day",
  empty: "Nothing in this range.",
  month: "Month",
  more: "+{count} more",
  next: "Next",
  previous: "Previous",
  today: "Today",
  week: "Week",
};
