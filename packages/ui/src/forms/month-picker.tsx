import { useTranslation } from "react-i18next";
import { useState } from "react"
import { CalendarDots, CaretLeft, CaretRight } from "@phosphor-icons/react"
import { cn, useFormatterConfig } from "@ozwals/utils"
import { Button } from "../button"
import { Popover, PopoverContent, PopoverTrigger } from "../popover"

// Month-granularity picker for `YYYY-MM` values. A native <input type="month">
// opens the browser's own day-level calendar on some platforms, which invites
// a precision the value does not carry — this one only ever offers a year and
// its twelve months.

type MonthPickerProps = {
  /** `YYYY-MM`. */
  value: string
  onChange: (value: string) => void
  /** Latest selectable month, also `YYYY-MM`. */
  max?: string
  /** Earliest selectable month, also `YYYY-MM`. */
  min?: string
  label?: string
  /** Set when a <Label htmlFor> points at this control. */
  id?: string
  disabled?: boolean
  className?: string
  labels?: { placeholder?: string; previousYear?: string; nextYear?: string }
}

const parseMonth = (value: string) => {
  const [year, month] = value.split("-").map(Number)
  if (!year || !month) return null
  return { year, month }
}

const toValue = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`

export function MonthPicker({
  value,
  onChange,
  max,
  min,
  label,
  id,
  disabled,
  className,
  labels,
}: MonthPickerProps) {
  const { t } = useTranslation("common");
  const l = { placeholder: t("ui.month.placeholder"), previousYear: t("ui.month.previousYear"), nextYear: t("ui.month.nextYear"), ...labels }
  const { locale } = useFormatterConfig()
  const formatDate = (date: Date, pattern: "MMM" | "MMMM yyyy") =>
    new Intl.DateTimeFormat(locale, pattern === "MMM" ? { month: "short" } : { month: "long", year: "numeric" }).format(date)
  const parsed = parseMonth(value)
  const [open, setOpen] = useState(false)
  // The visible year is browsable on its own, so the reader can step to
  // another year before committing to a month.
  const [year, setYear] = useState(parsed?.year ?? new Date().getFullYear())

  const maxMonth = max ? parseMonth(max) : null
  const minMonth = min ? parseMonth(min) : null
  const isDisabled = (month: number) => {
    if (maxMonth && (year > maxMonth.year || (year === maxMonth.year && month > maxMonth.month))) {
      return true
    }
    if (minMonth && (year < minMonth.year || (year === minMonth.year && month < minMonth.month))) {
      return true
    }
    return false
  }

  const monthLabel = (month: number, pattern: "MMM" | "MMMM yyyy") =>
    formatDate(new Date(year, month - 1, 1), pattern)

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        // Reopening always lands on the selected month's year.
        if (next && parsed) setYear(parsed.year)
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label={label}
          className={cn(
            "w-44 justify-between px-3 font-normal",
            !parsed && "text-muted-foreground",
            className,
          )}
        >
          <span className="flex items-center gap-2">
            <CalendarDots className="size-4 text-muted-foreground" />
            {parsed
              ? formatDate(new Date(parsed.year, parsed.month - 1, 1), "MMMM yyyy")
              : (label ?? l.placeholder)}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <div className="flex items-center justify-between border-b border-border px-2 py-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setYear(year - 1)}
            disabled={Boolean(minMonth) && year <= (minMonth?.year ?? year)}
            aria-label={l.previousYear}
          >
            <CaretLeft className="size-4" />
          </Button>
          <span className="text-sm font-semibold tabular-nums text-foreground">
            {year}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setYear(year + 1)}
            disabled={Boolean(maxMonth) && year >= (maxMonth?.year ?? year)}
            aria-label={l.nextYear}
          >
            <CaretRight className="size-4" />
          </Button>
        </div>
        <div className="grid grid-cols-4 gap-1 p-2">
          {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => {
            const selected = parsed?.year === year && parsed.month === month
            return (
              <button
                key={month}
                type="button"
                disabled={isDisabled(month)}
                aria-current={selected ? "true" : undefined}
                title={monthLabel(month, "MMMM yyyy")}
                onClick={() => {
                  onChange(toValue(year, month))
                  setOpen(false)
                }}
                className={cn(
                  "h-8 rounded-[var(--radius-button)] text-sm text-foreground outline-none transition-colors",
                  "hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-ring/50",
                  "disabled:pointer-events-none disabled:opacity-40",
                  selected &&
                    "bg-primary font-semibold text-primary-foreground hover:bg-primary",
                )}
              >
                {monthLabel(month, "MMM")}
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
