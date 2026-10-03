import { useState, type ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { Button, Caption, FieldMessage, Text } from "@ozwals/ui";
import { cn } from "@ozwals/utils";
import { ValueHelp, type ValueHelpProps } from "./value-help";

/**
 * The button that opens a `ValueHelp`, showing what is chosen now.
 *
 * Not an empty box with a magnifier: a picker that hides its current value
 * behind a click makes the reader open it to find out what they already
 * picked. The chosen record is drawn by the page (`display` — code, name,
 * the one fact that tells two alike apart); with nothing chosen the
 * placeholder says what can be searched by.
 *
 * Used bare outside a form (a stock card's part, inside a `FilterField`), and
 * by `ValueHelpField` inside one.
 */
export function ValueHelpTrigger({
  value,
  placeholder,
  onOpen,
  invalid = false,
  disabled = false,
  name,
  id,
  className,
}: {
  /** The chosen record as the page draws it; `null` when nothing is chosen. */
  value: ReactNode;
  placeholder: string;
  onOpen: () => void;
  invalid?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
  className?: string;
}) {
  return (
    <Button
      type="button"
      id={id}
      name={name}
      variant="outline"
      disabled={disabled}
      aria-invalid={invalid ? true : undefined}
      aria-haspopup="dialog"
      onClick={onOpen}
      className={cn(
        "w-full min-w-0 justify-between px-3 font-normal",
        invalid && "border-danger",
        className,
      )}
      data-component="value-help-trigger"
    >
      {value ? (
        <span className="flex min-w-0 items-center gap-2 text-foreground">{value}</span>
      ) : (
        <span className="truncate-safe text-muted-foreground">{placeholder}</span>
      )}
      <MagnifyingGlass className="text-muted-foreground" />
    </Button>
  );
}

type PickerProps<Row> = Omit<
  ValueHelpProps<Row>,
  "open" | "onOpenChange" | "onSelect" | "selectedKeys" | "multiple"
>;

export type ValueHelpFieldProps<TFieldValues extends FieldValues, Row> = PickerProps<Row> & {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  /** One line under the label — what the choice decides. */
  description?: string;
  /** What the empty trigger says: what can be searched by. */
  placeholder: string;
  /** How the chosen record reads on the trigger. */
  display: (row: Row) => ReactNode;
  /**
   * What the form stores for a row. Default: its `rowKey` — the id, not the
   * name, so a renamed customer is still the same customer.
   */
  toValue?: (row: Row) => string;
  /**
   * Side effects of a pick, beyond storing the value — filling the shipping
   * address and payment term from the customer (PRINSIP §6).
   */
  onPick?: (row: Row) => void;
  disabled?: boolean;
};

/**
 * A `ValueHelp` bound to a `react-hook-form` field (`C-ValueHelpField`).
 *
 * The same shape as every `*Field` in `@ozwals/ui/forms` — label, optional
 * description, the control, the field's error under it — so a customer picked
 * from four hundred sits in a form exactly where a date or a select would.
 * The trigger shows the chosen record, and the dialog opens with it ticked.
 */
export function ValueHelpField<TFieldValues extends FieldValues, Row>({
  control,
  name,
  label,
  description,
  placeholder,
  display,
  toValue,
  onPick,
  disabled,
  ...picker
}: ValueHelpFieldProps<TFieldValues, Row>) {
  const [open, setOpen] = useState(false);
  const valueOf = toValue ?? picker.rowKey;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const chosen = picker.rows.find((row) => valueOf(row) === field.value);
        return (
          <div className="block" data-component="value-help-field">
            <Text as="span" className="block font-medium">
              {label}
            </Text>
            {description ? (
              <Caption as="span" className="mt-1 block">
                {description}
              </Caption>
            ) : null}
            <ValueHelpTrigger
              name={field.name}
              value={chosen ? display(chosen) : null}
              placeholder={placeholder}
              invalid={Boolean(fieldState.error)}
              disabled={disabled}
              onOpen={() => setOpen(true)}
              className="mt-2"
            />
            <FieldMessage>{fieldState.error?.message}</FieldMessage>
            <ValueHelp
              {...picker}
              title={picker.title}
              open={open}
              onOpenChange={(next) => {
                setOpen(next);
                if (!next) field.onBlur();
              }}
              selectedKeys={chosen ? [picker.rowKey(chosen)] : []}
              onSelect={([row]) => {
                if (!row) return;
                field.onChange(valueOf(row));
                onPick?.(row);
              }}
            />
          </div>
        );
      }}
    />
  );
}
