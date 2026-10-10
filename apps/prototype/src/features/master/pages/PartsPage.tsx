/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { Package, WarningCircle } from "@phosphor-icons/react";
import { z } from "zod";
import { Code, CurrencyField, DecimalField, Money, NumberField, Percent, SelectField, Status, TextField, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission, useCanSeeMoney } from "@ozwals/auth";
import { downloadCsv } from "@ozwals/utils";
import { branchQueries, marginPctOf, partApi, partQueries, referenceQueries, supplierQueries, type Part, type PartBody } from "../master.api";
import { MasterListPage, StatusFilter } from "../components/MasterListPage";
import { CsvImportDialog } from "../components/CsvImportDialog";
import { PartDetailPanels } from "../components/PartDetailPanels";
import { useOptions, useStatusOptions, zDecimal, zDecimalOptional, zInt, zRequired, zStatus } from "../lib/options";
import type { ActiveStatus } from "../lib/crud";

const schema = z.object({
  code: zRequired.max(20),
  name: zRequired,
  categoryId: zRequired,
  uomId: zRequired,
  materialId: z.string(),
  lastBuyPrice: zDecimal,
  sellPrice: zDecimalOptional,
  leadTimeDays: zInt,
  mainSupplierId: z.string(),
  minQty: z.record(z.string(), zDecimal),
  status: zStatus,
});
type Values = z.infer<typeof schema>;

const toBody = (v: Values): PartBody => ({
  ...v,
  materialId: v.materialId || undefined,
  sellPrice: v.sellPrice || undefined,
  mainSupplierId: v.mainSupplierId || undefined,
});

export function PartsPage() {
  const { t } = useTranslation("master");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const [importing, setImporting] = useState(false);
  const [params] = useSearchParams();
  const query = partQueries.useList({ q: search, filter: { status }, sort: [{ field: "code", direction: "asc" }] });
  const save = partQueries.useSave();
  const remove = partQueries.useDelete();
  const canWrite = useHasPermission("master.part.write");
  const canSeeMoney = useCanSeeMoney();

  const categories = useOptions(referenceQueries.categories.useLookup().data?.rows);
  const uoms = useOptions(referenceQueries.uom.useLookup().data?.rows, false);
  const materials = useOptions(referenceQueries.materials.useLookup().data?.rows);
  const suppliers = useOptions(supplierQueries.useLookup().data?.rows);
  const branchRows = branchQueries.useLookup().data?.rows;
  const branches = useMemo(() => branchRows ?? [], [branchRows]);
  const { options: statusOptions, descriptor } = useStatusOptions();

  const emptyValues = useMemo<Values>(
    () => ({
      code: "", name: "", categoryId: "", uomId: "", materialId: "", lastBuyPrice: "0", sellPrice: "", leadTimeDays: 7, mainSupplierId: "",
      minQty: Object.fromEntries(branches.map((b) => [b.id, "0"])), status: "aktif",
    }),
    [branches],
  );

  const columns = useMemo<DataTableColumn<Part>[]>(
    () => [
      { id: "code", header: t("parts.columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      {
        id: "name",
        header: t("parts.columns.name"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="text-xs text-muted-foreground">{categories.nameOf(row.original.categoryId)}</span>
          </div>
        ),
      },
      { id: "uom", header: t("parts.columns.uom"), meta: { hideBelow: "md" }, cell: ({ row }) => uoms.codeOf(row.original.uomId) },
      ...(canSeeMoney
        ? [
            { id: "avgPrice", header: t("parts.columns.avgPrice"), meta: { align: "end" as const }, cell: ({ row }: { row: { original: Part } }) => <Money value={row.original.avgPrice} /> },
            { id: "sellPrice", header: t("parts.columns.sellPrice"), meta: { align: "end" as const, hideBelow: "sm" as const }, cell: ({ row }: { row: { original: Part } }) => <Money value={row.original.sellPrice} /> },
            {
              id: "margin",
              header: t("parts.columns.margin"),
              meta: { align: "end" as const, hideBelow: "lg" as const },
              cell: ({ row }: { row: { original: Part } }) => {
                const margin = marginPctOf(row.original);
                if (margin === null) return <span className="text-muted-foreground">—</span>;
                return (
                  <span className="inline-flex items-center gap-1">
                    {margin <= 0 ? <WarningCircle className="text-danger" weight="fill" /> : null}
                    <Percent value={String(margin)} decimals={1} tone={margin <= 0 ? "danger" : margin < 10 ? "warning" : undefined} />
                  </span>
                );
              },
            },
          ]
        : []),
      { id: "leadTime", header: t("parts.columns.leadTime"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => t("common.days", { count: row.original.leadTimeDays }) },
      { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> },
    ],
    [t, categories, uoms, descriptor, canSeeMoney],
  );

  const importFields = [
    { id: "code", label: t("parts.fields.code"), required: true },
    { id: "name", label: t("parts.fields.name"), required: true },
    { id: "categoryCode", label: t("parts.fields.category"), required: true },
    { id: "uomCode", label: t("parts.fields.uom"), required: true },
    { id: "lastBuyPrice", label: t("parts.fields.lastBuyPrice"), required: true },
    { id: "sellPrice", label: t("parts.fields.sellPrice") },
    { id: "leadTimeDays", label: t("parts.fields.leadTimeDays") },
  ];

  return (
    <>
      <MasterListPage<Part, Values, PartBody>
        prefix="parts"
        initialNew={params.get("new") === "1"}
        icon={Package}
        canWrite={canWrite}
        query={query}
        save={save}
        remove={remove}
        columns={columns}
        schema={schema}
        emptyValues={emptyValues}
        toValues={(p) => ({
          code: p.code, name: p.name, categoryId: p.categoryId, uomId: p.uomId, materialId: p.materialId ?? "", lastBuyPrice: p.lastBuyPrice,
          sellPrice: p.sellPrice ?? "", leadTimeDays: p.leadTimeDays, mainSupplierId: p.mainSupplierId ?? "",
          minQty: Object.fromEntries(branches.map((b) => [b.id, p.minQty[b.id] ?? "0"])), status: p.status,
        })}
        toBody={toBody}
        nameOf={(p) => p.name}
        search={search}
        onSearchChange={setSearch}
        filterBar={<StatusFilter value={status} onChange={setStatus} />}
        modalSize="xl"
        onExport={(rows) =>
          downloadCsv(
            "parts",
            ["code", "name", "category", "uom", "material", "lastBuyPrice", "avgPrice", "sellPrice", "leadTimeDays", "supplier", "status"],
            rows.map((p) => [p.code, p.name, categories.codeOf(p.categoryId), uoms.codeOf(p.uomId), materials.codeOf(p.materialId), p.lastBuyPrice, p.avgPrice, p.sellPrice ?? "", p.leadTimeDays, suppliers.codeOf(p.mainSupplierId), p.status]),
          )
        }
        onImport={() => setImporting(true)}
        renderFields={(control, form, editing) => (
          <>
            <TextField control={control} name="code" label={t("parts.fields.code")} placeholder="BEA-0001" />
            <TextField control={control} name="name" label={t("parts.fields.name")} />
            <SelectField control={control} name="categoryId" label={t("parts.fields.category")} options={categories.options} placeholder={t("common.select")} />
            <SelectField control={control} name="uomId" label={t("parts.fields.uom")} options={uoms.options} placeholder={t("common.select")} />
            <SelectField control={control} name="materialId" label={t("parts.fields.material")} options={materials.options} placeholder={t("common.select")} />
            <SelectField control={control} name="mainSupplierId" label={t("parts.fields.mainSupplier")} options={suppliers.options} placeholder={t("common.select")} />
            {canSeeMoney ? (
              <>
                <CurrencyField control={control} name="lastBuyPrice" label={t("parts.fields.lastBuyPrice")} currency="IDR" />
                <CurrencyField control={control} name="sellPrice" label={t("parts.fields.sellPrice")} currency="IDR" />
              </>
            ) : null}
            <NumberField control={control} name="leadTimeDays" label={t("parts.fields.leadTimeDays")} min={0} suffix={t("common.daysSuffix")} />
            {editing && canSeeMoney ? (
              <div className="text-sm">
                <span className="block font-medium">{t("parts.fields.avgPrice")}</span>
                <span className="mt-2 block text-muted-foreground"><Money value={editing.avgPrice} inline /> · {t("parts.avgPriceHint")}</span>
                {(() => {
                  const sell = form.watch("sellPrice");
                  if (!sell || Number(sell) <= 0) return null;
                  const margin = ((Number(sell) - Number(editing.avgPrice)) / Number(sell)) * 100;
                  if (margin > 0) return null;
                  return (
                    <span className="mt-2 flex items-center gap-1 text-danger">
                      <WarningCircle weight="fill" /> {t("parts.marginWarning")}
                    </span>
                  );
                })()}
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <span className="text-sm font-medium">{t("parts.fields.minQty")}</span>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {branches.map((b) => (
                  <DecimalField key={b.id} control={control} name={`minQty.${b.id}` as `minQty.${string}`} label={b.name} suffix={uoms.codeOf(form.watch("uomId")) === "—" ? undefined : uoms.codeOf(form.watch("uomId"))} />
                ))}
              </div>
            </div>
            <SelectField control={control} name="status" label={t("common.columns.status")} options={statusOptions} />
            {editing ? (
              <div className="sm:col-span-2">
                <PartDetailPanels partId={editing.id} />
              </div>
            ) : null}
          </>
        )}
      />
      <CsvImportDialog<PartBody>
        open={importing}
        onClose={() => setImporting(false)}
        title={t("parts.importTitle")}
        fields={importFields}
        create={partApi.create}
        onDone={() => void query.refetch()}
        toBody={(r) => {
          const category = [...categories.byId.values()].find((c) => c.code === r.categoryCode);
          const uom = [...uoms.byId.values()].find((u) => u.code === r.uomCode);
          if (!r.code || !r.name) throw new Error(t("errors.required"));
          if (!category) throw new Error(t("parts.importUnknownCategory", { code: r.categoryCode }));
          if (!uom) throw new Error(t("parts.importUnknownUom", { code: r.uomCode }));
          if (!/^\d+(\.\d+)?$/.test(r.lastBuyPrice)) throw new Error(t("errors.numberInvalid"));
          return {
            code: r.code, name: r.name, categoryId: category.id, uomId: uom.id, lastBuyPrice: r.lastBuyPrice, sellPrice: r.sellPrice || undefined,
            leadTimeDays: Number(r.leadTimeDays || 7), minQty: Object.fromEntries(branches.map((b) => [b.id, "0"])), status: "aktif",
          };
        }}
      />
    </>
  );
}
