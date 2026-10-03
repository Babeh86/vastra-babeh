import { useId } from "react";
import { CheckCircle, XCircle } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";

export type MeasurementSpec = {
  /** Nominal value, e.g. 25.0 */
  nominal: number;
  /** Lower / upper specification limits (absolute). */
  lsl: number;
  usl: number;
  unit: string;
};

export type MeasurementVerdict = "pass" | "fail" | null;

export function judgeMeasurement(value: string, spec: MeasurementSpec): MeasurementVerdict {
  if (value.trim() === "") return null;
  const n = Number(value.replace(",", "."));
  if (Number.isNaN(n)) return null;
  return n >= spec.lsl && n <= spec.usl ? "pass" : "fail";
}

/**
 * A measured value checked against its tolerance — dimension, torque, coating
 * thickness, temperature. Turns green or red the moment a value is typed.
 * Measurements are engineering numbers, not money, so a plain string field
 * parsed on judge is enough.
 */
export function MeasurementInput({
  label,
  spec,
  value,
  onChange,
  disabled,
  className,
}: {
  label: string;
  spec: MeasurementSpec;
  value: string;
  onChange: (value: string, verdict: MeasurementVerdict) => void;
  disabled?: boolean;
  className?: string;
}) {
  const verdict = judgeMeasurement(value, spec);
  const id = useId();
  return (
    <div className={cn("space-y-1", className)}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        <span className="block font-mono text-xs font-normal text-muted-foreground">
          {spec.nominal} {spec.unit} · {spec.lsl} – {spec.usl}
        </span>
      </label>
      <div className="relative">
        <input
          id={id}
          inputMode="decimal"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value, judgeMeasurement(e.target.value, spec))}
          className={cn(
            "h-[var(--control-h)] w-full rounded-[var(--radius-input)] border bg-surface px-3 pr-24 text-sm tabular-nums outline-none transition-colors",
            verdict === "pass" && "border-success bg-success/5",
            verdict === "fail" && "border-danger bg-danger/5",
            verdict === null && "border-border focus:border-primary",
          )}
        />
        <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-xs font-semibold">
          <span className="text-muted-foreground">{spec.unit}</span>
          {verdict === "pass" ? (
            <span className="flex items-center gap-0.5 text-success">
              <CheckCircle weight="fill" className="size-4" /> OK
            </span>
          ) : null}
          {verdict === "fail" ? (
            <span className="flex items-center gap-0.5 text-danger">
              <XCircle weight="fill" className="size-4" /> NG
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}
