import { DatePicker } from "./date-picker";
import { Input } from "../input";
import { cn } from "@ozwals/utils";

/**
 * Standalone, plain `value`/`onChange` controlled component — no
 * `react-hook-form` dependency, same as `DatePicker` which it composes.
 */
export type DateTimePickerProps = {
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
};

export function DateTimePicker({ value = "", onChange, disabled, className }: DateTimePickerProps) {
  const [date = "", time = ""] = value.split("T");
  const normalizedTime = time.slice(0, 5);
  const setDate = (nextDate: string) =>
    onChange(nextDate ? `${nextDate}T${normalizedTime || "00:00"}` : "");
  const setTime = (nextTime: string) => {
    if (!date) return;
    onChange(`${date}T${nextTime}`);
  };

  return (
    <div className={cn("grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem]", className)}>
      <DatePicker className="w-full" value={date} disabled={disabled} onChange={setDate} />
      <Input
        type="time"
        aria-label="Time"
        value={normalizedTime}
        disabled={disabled || !date}
        onChange={(event) => setTime(event.target.value)}
      />
    </div>
  );
}
