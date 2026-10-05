import { useEffect } from "react";
import { ApiError } from "@ozwals/api-client";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import type { StatusDescriptor } from "@ozwals/ui";
import type { OpnameStatus } from "./warehouse.api";

export const OPNAME_TONE: Record<OpnameStatus, StatusDescriptor["tone"]> = { draft: "neutral", counting: "info", review: "warning", posted: "success", cancelled: "neutral" };

/** 422 dari server → pesan di bawah field yang bersangkutan. True bila ada yang ditempel. */
export function applyFieldErrors<V extends FieldValues>(form: UseFormReturn<V>, error: unknown): boolean {
  if (!(error instanceof ApiError) || !error.fieldErrors) return false;
  for (const [field, messages] of Object.entries(error.fieldErrors)) form.setError(field as Path<V>, { message: messages[0] });
  return true;
}

/** Pesan umum (409, 403, 422 tanpa field yang dikenal) untuk MessageStrip. */
export function generalError(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof ApiError && error.fieldErrors && Object.keys(error.fieldErrors).length) return error.message;
  return error instanceof Error ? error.message : String(error);
}

/** Reset form setiap kali modal dibuka. */
export function useResetOnOpen<V extends FieldValues>(open: boolean, form: UseFormReturn<V>, values: () => V, extra?: () => void) {
  const { reset } = form;
  useEffect(() => {
    if (open) {
      reset(values());
      extra?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat modal dibuka saja
  }, [open, reset]);
}
