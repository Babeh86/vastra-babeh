import { format, isValid, parseISO } from "date-fns";
import { CalendarBlank } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Button } from "../button";
import { Calendar } from "../calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../popover";
import { cn } from "@ozwals/utils";

/**
 * Standalone, plain `value`/`onChange` controlled component — no
 * `react-hook-form` dependency. Not a `Controller`-based field: keep it that
 * way, it is composed into `DateTimePicker` and used directly outside forms.
 */
export type DatePickerProps = {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  maxDate?: Date;
  minDate?: Date;
  className?: string;
  clearable?: boolean;
};

export function DatePicker({
  value,
  onChange,
  placeholder = "Select date",
  disabled,
  maxDate,
  minDate = new Date(1900, 0, 1),
  className,
  clearable = true,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => {
    if (!value) return undefined;
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : undefined;
  }, [value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-52 justify-between px-3 font-normal",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          <span>{selected ? format(selected, "dd MMM yyyy") : placeholder}</span>
          <CalendarBlank className="size-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={
            [
              maxDate ? { after: maxDate } : undefined,
              minDate ? { before: minDate } : undefined,
            ].filter(Boolean) as Array<{ after: Date } | { before: Date }>
          }
          onSelect={(date) => {
            if (!date) return;
            onChange(format(date, "yyyy-MM-dd"));
            setOpen(false);
          }}
        />
        {clearable && selected ? (
          <div className="border-t border-border px-2.5 py-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear date
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
