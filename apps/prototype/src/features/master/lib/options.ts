import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { SelectOption, StatusDescriptor } from "@ozwals/ui";
import { z } from "zod";
import type { ActiveStatus } from "./crud";

/** Baris rujukan (uom, kategori, cabang, …) → opsi select, sekaligus peta id → label. */
export function useOptions<T extends { id: string; code?: string; name: string }>(rows: T[] | undefined, withCode = true) {
  return useMemo(() => {
    const list = rows ?? [];
    const label = (r: T) => (withCode && r.code ? `${r.code} — ${r.name}` : r.name);
    const options: SelectOption[] = list.map((r) => ({ value: r.id, label: label(r) }));
    const byId = new Map(list.map((r) => [r.id, r]));
    return { options, byId, nameOf: (id: string | null | undefined) => (id ? (byId.get(id)?.name ?? "—") : "—"), codeOf: (id: string | null | undefined) => (id ? (byId.get(id)?.code ?? "—") : "—") };
  }, [rows, withCode]);
}

export function useStatusOptions() {
  const { t } = useTranslation("master");
  const options: SelectOption[] = [
    { value: "aktif", label: t("common.status.aktif") },
    { value: "nonaktif", label: t("common.status.nonaktif") },
  ];
  const descriptor = (s: ActiveStatus): StatusDescriptor => ({ id: s, label: t(`common.status.${s}`), tone: s === "aktif" ? "success" : "neutral" });
  return { options, descriptor };
}

// Potongan zod yang dipakai berulang; pesannya kunci i18n yang diterjemahkan FieldMessage.
export const zRequired = z.string().min(1, "master:errors.required");
export const zDecimal = z.string().regex(/^\d+(\.\d+)?$/, "master:errors.numberInvalid");
export const zDecimalOptional = zDecimal.or(z.literal(""));
export const zEmailOptional = z.string().email("master:errors.emailInvalid").or(z.literal(""));
export const zInt = z.number({ message: "master:errors.numberInvalid" }).int().min(0, "master:errors.numberInvalid");
export const zStatus = z.enum(["aktif", "nonaktif"]);
