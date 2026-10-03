import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { isDecimal } from "@ozwals/types";
import { FieldMessage } from "./field-message";
import { Input } from "../input";
import { Caption, Text } from "../typography";

export type DecimalFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  description?: string;
  placeholder?: string;
  /** Rendered inside the field, before the value — a currency code, usually. */
  prefix?: string;
  /** Rendered inside the field, after the value — a unit, usually. */
  suffix?: string;
  disabled?: boolean;
};

/**
 * An exact decimal, typed.
 *
 * WHY THIS IS NOT `NumberField`
 * --------------------------------------------------------------------------
 * `NumberField` is for counts and bounds, and holds a JavaScript `number`,
 * which is right for those. It is wrong for anything the ledger will see.
 * Two separate faults made the old money path lossy:
 *
 *  1. `onChange(Number(event.target.value))` converted the typed text to a
 *     double on every keystroke. `12345678901234567.89` became
 *     `12345678901234568` before the form ever validated it.
 *  2. `type="number"` with `step="1"` made the browser treat any value with
 *     cents as invalid — a currency field that could not accept cents.
 *
 * So the value is held as the **string the user typed**, and never converted.
 *
 * WHY `type="text"` AND NOT `type="number"`
 * --------------------------------------------------------------------------
 * `type="number"` normalises and rejects per the browser's locale, discards
 * the text while it is mid-edit (`"1."` reads back as `""`), and exposes
 * `valueAsNumber`, which is the trap above waiting to be used again.
 * `inputMode="decimal"` still gives a numeric keypad on a phone.
 *
 * VALIDATION LIVES IN THE SCHEMA, NOT HERE
 * --------------------------------------------------------------------------
 * This component does not clear or rewrite what was typed: taking away a
 * half-finished number is how a user loses a line they were entering. It
 * marks the field invalid and lets the form's schema produce the message —
 * `z.string().refine(isDecimal, ...)` — so the rule is stated once, next to
 * every other rule for that form.
 */
export function DecimalField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  placeholder,
  prefix,
  suffix,
  disabled,
}: DecimalFieldProps<TFieldValues>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const raw = (field.value ?? "") as string;
        // Empty is "not filled in", which is the schema's business, not a
        // malformed value worth flagging while the user is still typing.
        const malformed = raw !== "" && !isDecimal(raw);

        return (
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
              {prefix ? (
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                  {prefix}
                </span>
              ) : null}
              <Input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={raw}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                // The typed text, unconverted. This is the whole point of the
                // component; a `Number()` here reintroduces the bug.
                onChange={(event) => field.onChange(event.target.value)}
                placeholder={placeholder}
                disabled={disabled}
                aria-invalid={fieldState.error || malformed ? true : undefined}
                className={cnField(prefix, suffix)}
              />
              {suffix ? (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                  {suffix}
                </span>
              ) : null}
            </span>
            <FieldMessage>{fieldState.error?.message}</FieldMessage>
          </label>
        );
      }}
    />
  );
}

/** Leaves room for whichever affixes are actually rendered. */
function cnField(prefix?: string, suffix?: string): string | undefined {
  if (prefix && suffix) return "pl-12 pr-10 text-right tabular-nums";
  if (prefix) return "pl-12 text-right tabular-nums";
  if (suffix) return "pr-10 text-right tabular-nums";
  return "text-right tabular-nums";
}
