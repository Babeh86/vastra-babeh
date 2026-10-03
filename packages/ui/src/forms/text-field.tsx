import type { ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { FieldMessage } from "./field-message";
import { Input } from "../input";
import { Caption, Text } from "../typography";

export type TextFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  description?: string;
  placeholder?: string;
  disabled?: boolean;
  type?: string;
  /**
   * Optional element rendered inside the input's own box, right-aligned
   * (e.g. a password-visibility toggle button). The caller owns its own
   * positioning class (`absolute right-3 ...`) — this prop only wraps the
   * input in a `relative` container so that positioning has something to
   * anchor to.
   */
  rightElement?: ReactNode;
  /** Extra content rendered next to the label, e.g. a "Forgot password?" link. */
  labelEndAdornment?: ReactNode;
};

export function TextField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  placeholder,
  disabled,
  type,
  rightElement,
  labelEndAdornment,
}: TextFieldProps<TFieldValues>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <label className="block">
          <span className="flex items-center justify-between gap-2">
            <Text as="span" className="font-medium">
              {label}
            </Text>
            {labelEndAdornment}
          </span>
          {description ? (
            <Caption as="span" className="mt-1 block">
              {description}
            </Caption>
          ) : null}
          <span className="relative mt-2 block">
            <Input
              {...field}
              type={type}
              value={field.value ?? ""}
              placeholder={placeholder}
              disabled={disabled}
              className={rightElement ? "pr-10" : undefined}
            />
            {rightElement}
          </span>
          <FieldMessage>{fieldState.error?.message}</FieldMessage>
        </label>
      )}
    />
  );
}
