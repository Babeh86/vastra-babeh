/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Lokasi (rak/area) diedit di dalam form cabangnya — satu dokumen, satu simpan.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFieldArray, type Control } from "react-hook-form";
import { Buildings, Plus, Trash } from "@phosphor-icons/react";
import { z } from "zod";
import { Badge, Button, Code, SelectField, Status, SwitchField, TextField, TextareaField, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { branchQueries, type Branch, type BranchBody } from "../master.api";
import { MasterListPage, StatusFilter } from "../components/MasterListPage";
import { useStatusOptions, zRequired, zStatus } from "../lib/options";
import type { ActiveStatus } from "../lib/crud";

const schema = z.object({
  code: zRequired.max(10),
  name: zRequired,
  address: z.string(),
  isProduction: z.boolean(),
  locations: z.array(z.object({ id: z.string().optional(), code: zRequired, name: zRequired })),
  status: zStatus,
});
type Values = z.infer<typeof schema>;
const empty: Values = { code: "", name: "", address: "", isProduction: false, locations: [], status: "aktif" };

export function BranchesPage() {
  const { t } = useTranslation("master");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const query = branchQueries.useList({ q: search, filter: { status }, sort: [{ field: "code", direction: "asc" }] });
  const { options: statusOptions, descriptor } = useStatusOptions();

  const columns = useMemo<DataTableColumn<Branch>[]>(
    () => [
      { id: "code", header: t("common.columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      {
        id: "name",
        header: t("common.columns.name"),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium">{row.original.name}</span>
            {row.original.isProduction ? <Badge variant="info">{t("branches.production")}</Badge> : null}
          </div>
        ),
      },
      { id: "address", header: t("branches.fields.address"), meta: { hideBelow: "md" }, cell: ({ row }) => row.original.address ?? "—" },
      { id: "locations", header: t("branches.columns.locations"), meta: { align: "end" }, cell: ({ row }) => row.original.locations.length },
      { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> },
    ],
    [t, descriptor],
  );

  return (
    <MasterListPage<Branch, Values, BranchBody>
      prefix="branches"
      icon={Buildings}
      canWrite={useHasPermission("master.branch.write")}
      query={query}
      save={branchQueries.useSave()}
      remove={branchQueries.useDelete()}
      columns={columns}
      schema={schema}
      emptyValues={empty}
      toValues={(b) => ({ code: b.code, name: b.name, address: b.address ?? "", isProduction: b.isProduction, locations: b.locations.map((l) => ({ ...l })), status: b.status })}
      toBody={(v) => ({ ...v, address: v.address || undefined })}
      nameOf={(b) => b.name}
      search={search}
      onSearchChange={setSearch}
      filterBar={<StatusFilter value={status} onChange={setStatus} />}
      renderFields={(control) => (
        <>
          <TextField control={control} name="code" label={t("common.columns.code")} placeholder="JKT" />
          <TextField control={control} name="name" label={t("common.columns.name")} />
          <div className="sm:col-span-2">
            <TextareaField control={control} name="address" label={t("branches.fields.address")} />
          </div>
          <SwitchField control={control} name="isProduction" label={t("branches.fields.isProduction")} description={t("branches.fields.isProductionHint")} />
          <SelectField control={control} name="status" label={t("common.columns.status")} options={statusOptions} />
          <LocationsEditor control={control} />
        </>
      )}
    />
  );
}

function LocationsEditor({ control }: { control: Control<Values> }) {
  const { t } = useTranslation("master");
  const locations = useFieldArray({ control, name: "locations" });
  return (
    <div className="sm:col-span-2">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">{t("branches.columns.locations")}</span>
        <Button type="button" size="sm" variant="outline" onClick={() => locations.append({ code: "", name: "" })}>
          <Plus />
          {t("branches.addLocation")}
        </Button>
      </div>
      {locations.fields.length === 0 ? <p className="text-sm text-muted-foreground">{t("branches.noLocations")}</p> : null}
      <div className="space-y-2">
        {locations.fields.map((field, i) => (
          <div key={field.id} className="grid grid-cols-[1fr_2fr_auto] items-end gap-2">
            <TextField control={control} name={`locations.${i}.code`} label={t("branches.fields.locationCode")} />
            <TextField control={control} name={`locations.${i}.name`} label={t("branches.fields.locationName")} />
            <Button type="button" size="icon" variant="ghost" aria-label={t("common.actions.delete")} onClick={() => locations.remove(i)}>
              <Trash />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
