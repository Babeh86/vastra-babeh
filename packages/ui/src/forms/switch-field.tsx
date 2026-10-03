import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { FieldMessage } from "./field-message";
import { Switch } from "../switch";
import { Text } from "../typography";

export type SwitchFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  /** Akibat menyalakannya, bukan pengulangan labelnya. */
  description?: string;
  disabled?: boolean;
};

/**
 * Sakelar boolean di dalam formulir.
 *
 * Bentuknya mengikuti `SelectField` baris demi baris — `Controller`, label,
 * primitif, `FieldMessage` — karena sebuah field yang menyusun dirinya
 * berbeda dari field di sebelahnya akan terlihat berbeda juga.
 *
 * Labelnya di kiri dan sakelarnya di kanan, bukan sakelar di bawah label
 * seperti field teks: sakelar sudah menyatakan keadaannya sendiri, dan
 * menaruhnya di baris tersendiri membuat kolom formulir terbaca sebagai daftar
 * yang setengahnya kosong.
 */
export function SwitchField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
}: SwitchFieldProps<TFieldValues>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        // Bukan `<label>`: yang dibungkusnya sebuah tombol, dan label yang
        // membungkus tombol membuat klik pada teksnya menekan tombol itu dua
        // kali di sebagian browser. Namanya diberikan lewat `aria-label`,
        // yang memang dituntut `Switch` sebagai type error — sakelar yang
        // diumumkan sebagai "button" tidak memberi tahu apa pun kepada
        // pembaca layar.
        <div>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Text as="span" className="font-medium">
                {label}
              </Text>
              {description ? (
                <Text as="span" className="mt-1 block text-sm text-muted-foreground">
                  {description}
                </Text>
              ) : null}
            </div>
            <Switch
              aria-label={label}
              checked={Boolean(field.value)}
              onCheckedChange={field.onChange}
              disabled={disabled}
              className="mt-1 shrink-0"
            />
          </div>
          <FieldMessage>{fieldState.error?.message}</FieldMessage>
        </div>
      )}
    />
  );
}
