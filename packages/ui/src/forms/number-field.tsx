import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { FieldMessage } from "./field-message";
import { Input } from "../input";
import { Caption, Text } from "../typography";

export type NumberFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  description?: string;
  placeholder?: string;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
};

/**
 * Numeric input that keeps `undefined` for an empty field rather than
 * coercing to 0 — otherwise a cleared "minimum stock" silently becomes a real
 * zero and the required-field rule never fires.
 */
export function NumberField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  placeholder,
  suffix,
  min,
  max,
  step,
  disabled,
}: NumberFieldProps<TFieldValues>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <label className="block">
          <Text as="span" className="font-medium">
            {label}
          </Text>
          {description ? (
            <Caption as="span" className="mt-1 block">
              {description}
            </Caption>
          ) : null}
          <span className="relative mt-2 block">
            <Input
              type="number"
              inputMode="numeric"
              value={field.value ?? ""}
              onChange={(event) =>
                field.onChange(event.target.value === "" ? undefined : event.target.valueAsNumber)
              }
              onBlur={field.onBlur}
              name={field.name}
              ref={field.ref}
              min={min}
              max={max}
              step={step}
              placeholder={placeholder}
              disabled={disabled}
              className={suffix ? "pr-12 numeric" : "numeric"}
            />
            {suffix ? (
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                {suffix}
              </span>
            ) : null}
          </span>
          <FieldMessage>{fieldState.error?.message}</FieldMessage>
        </label>
      )}
    />
  );
}
