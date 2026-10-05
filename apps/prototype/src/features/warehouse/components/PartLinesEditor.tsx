/**
 * Baris dokumen gudang: part + qty (+ harga bila perlu). Dipakai form barang masuk/keluar
 * dan form transfer. Menampilkan stok tersedia bila `availableOf` diberikan.
 */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Controller, useFieldArray, type Control, type FieldValues, type Path } from "react-hook-form";
import { Plus, Trash } from "@phosphor-icons/react";
import { Button, CurrencyField, DecimalField, FieldMessage, SearchableSelect } from "@ozwals/ui";
import { partQueries, referenceQueries } from "@/features/master/master.api";

export type PartLine = { partId: string; qty: string; unitCost?: string };
type WithLines = FieldValues & { lines: PartLine[] };

export function PartLinesEditor<V extends WithLines>({
  control,
  showPrice = false,
  availableOf,
}: {
  control: Control<V>;
  showPrice?: boolean;
  /** Qty tersedia untuk part — ditampilkan di bawah pilihan part. */
  availableOf?: (partId: string) => string | undefined;
}) {
  const { t } = useTranslation("warehouse");
  // useFieldArray tidak bisa menebak nama array dari generic; nama tetap "lines".
  const lines = useFieldArray({ control: control as unknown as Control<WithLines>, name: "lines" });
  const partRows = partQueries.useLookup().data?.rows;
  const uomRows = referenceQueries.uom.useLookup().data?.rows;
  const options = useMemo(
    () => (partRows ?? []).filter((p) => p.status === "aktif").map((p) => ({ value: p.id, label: `${p.code} — ${p.name}`, searchText: `${p.code} ${p.name}` })),
    [partRows],
  );
  const uomOf = (partId: string) => uomRows?.find((u) => u.id === partRows?.find((p) => p.id === partId)?.uomId)?.code;
  const path = (i: number, field: keyof PartLine) => `lines.${i}.${field}` as Path<V>;

  return (
    <div className="sm:col-span-2">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">{t("lines.title")}</span>
        <Button type="button" size="sm" variant="outline" onClick={() => lines.append({ partId: "", qty: "1", unitCost: showPrice ? "0" : undefined })}>
          <Plus />
          {t("lines.add")}
        </Button>
      </div>
      <div className="space-y-3">
        {lines.fields.map((field, i) => (
          <div key={field.id} className={`grid items-start gap-2 ${showPrice ? "sm:grid-cols-[2fr_1fr_1fr_auto]" : "sm:grid-cols-[3fr_1fr_auto]"}`}>
            <Controller
              control={control}
              name={path(i, "partId")}
              render={({ field: f, fieldState }) => {
                const available = f.value && availableOf ? availableOf(f.value as string) : undefined;
                return (
                  <div>
                    <span className="mb-2 block text-sm font-medium">{t("lines.part")}</span>
                    <SearchableSelect value={(f.value as string) ?? ""} onChange={f.onChange} options={options} placeholder={t("lines.pickPart")} searchPlaceholder={t("lines.searchPart")} emptyMessage={t("lines.noPart")} />
                    {available !== undefined ? (
                      <span className="mt-1 block text-xs text-muted-foreground">{t("lines.available", { qty: Number(available), uom: uomOf(f.value as string) ?? "" })}</span>
                    ) : null}
                    <FieldMessage>{fieldState.error?.message}</FieldMessage>
                  </div>
                );
              }}
            />
            <DecimalField control={control} name={path(i, "qty")} label={t("lines.qty")} />
            {showPrice ? <CurrencyField control={control} name={path(i, "unitCost")} label={t("lines.price")} currency="IDR" /> : null}
            <Button type="button" size="icon" variant="ghost" className="sm:mt-7" aria-label={t("lines.remove")} onClick={() => lines.remove(i)} disabled={lines.fields.length === 1}>
              <Trash />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
