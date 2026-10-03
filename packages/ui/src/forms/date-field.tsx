import { format, parseISO } from "date-fns";
import { CalendarBlank } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { FieldMessage } from "./field-message";
import { Button } from "../button";
import { Calendar } from "../calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../popover";
import { Caption, Text } from "../typography";

export type DateFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  /** One line under the label — what the date decides, as the other fields have. */
  description?: string;
  disabled?: boolean;
};

function formatValue(value: unknown) {
  if (typeof value !== "string" || !value) {
    return "Select date";
  }

  return format(parseISO(value), "dd MMM yyyy");
}

function toInputValue(date: Date) {
  return format(date, "yyyy-MM-dd");
}

export function DateField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
}: DateFieldProps<TFieldValues>) {
  const [open, setOpen] = useState(false);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const selectedDate =
          typeof field.value === "string" && field.value ? parseISO(field.value) : undefined;

        return (
          <div className="block">
            <Text as="span" className="font-medium">
              {label}
            </Text>
            {description ? (
              <Caption as="span" className="mt-1 block">
                {description}
              </Caption>
            ) : null}
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  disabled={disabled}
                  className="mt-2 w-full justify-between px-3 font-normal"
                >
                  <span>{formatValue(field.value)}</span>
                  <CalendarBlank className="size-4 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    if (date) {
                      field.onChange(toInputValue(date));
                      setOpen(false);
                    }
                  }}
                  captionLayout="dropdown"
                />
              </PopoverContent>
            </Popover>
            <FieldMessage>{fieldState.error?.message}</FieldMessage>
          </div>
        );
      }}
    />
  );
}
