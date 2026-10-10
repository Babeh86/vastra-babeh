/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Jabatan operator + tarif dasar per jam (PRD §4.1). Tarif ini dipakai Engineering
 * (labor estimasi) dan Production (biaya tenaga kerja aktual). Sebuah jabatan boleh
 * punya tarif khusus per workstation.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash, UsersThree } from "@phosphor-icons/react";
import { z } from "zod";
import { useFieldArray, type Control } from "react-hook-form";
import {
  Badge,
  Button,
  Code,
  CurrencyField,
  Money,
  SelectField,
  Status,
  TextField,
  type DataTableColumn,
} from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { machineQueries, positionQueries, type Position, type PositionBody } from "../master.api";
import { MasterListPage, StatusFilter } from "../components/MasterListPage";
import { useOptions, useStatusOptions, zDecimal, zRequired, zStatus } from "../lib/options";
import type { ActiveStatus } from "../lib/crud";

const schema = z.object({
  code: zRequired.max(20),
  name: zRequired,
  hourlyRate: zDecimal,
  status: zStatus,
  workstationRates: z.array(z.object({ machineId: zRequired, hourlyRate: zDecimal })),
});
type Values = z.infer<typeof schema>;
const empty: Values = { code: "", name: "", hourlyRate: "0", status: "aktif", workstationRates: [] };

export function PositionsPage() {
  const { t } = useTranslation("master");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const query = positionQueries.useList({
    q: search,
    filter: { status },
    sort: [{ field: "code", direction: "asc" }],
  });
  const machines = machineQueries.useLookup().data?.rows;
  const machineOptions = useOptions(machines);
  const { options: statusOptions, descriptor } = useStatusOptions();

  const columns = useMemo<DataTableColumn<Position>[]>(
    () => [
      {
        id: "code",
        header: t("common.columns.code"),
        cell: ({ row }) => <Code value={row.original.code} />,
      },
      {
        id: "name",
        header: t("common.columns.name"),
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        id: "rate",
        header: t("positions.fields.hourlyRate"),
        meta: { align: "end" },
        cell: ({ row }) => <Money value={row.original.hourlyRate} />,
      },
      {
        id: "overrides",
        header: t("positions.columns.workstationRates"),
        meta: { align: "end", hideBelow: "md" },
        cell: ({ row }) =>
          row.original.workstationRates.length ? (
            <Badge variant="info">{t("positions.overrideCount", { count: row.original.workstationRates.length })}</Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "status",
        header: t("common.columns.status"),
        cell: ({ row }) => <Status status={descriptor(row.original.status)} />,
      },
    ],
    [t, descriptor],
  );

  return (
    <MasterListPage<Position, Values, PositionBody>
      prefix="positions"
      icon={UsersThree}
      canWrite={useHasPermission("master.reference.write")}
      query={query}
      save={positionQueries.useSave()}
      remove={positionQueries.useDelete()}
      columns={columns}
      schema={schema}
      emptyValues={empty}
      toValues={(p) => ({ code: p.code, name: p.name, hourlyRate: p.hourlyRate, status: p.status, workstationRates: p.workstationRates })}
      toBody={(v) => v}
      nameOf={(p) => p.name}
      search={search}
      onSearchChange={setSearch}
      filterBar={<StatusFilter value={status} onChange={setStatus} />}
      renderFields={(control) => (
        <>
          <TextField
            control={control}
            name="code"
            label={t("common.columns.code")}
            placeholder="OP-LAS"
          />
          <TextField control={control} name="name" label={t("common.columns.name")} />
          <CurrencyField
            control={control}
            name="hourlyRate"
            label={t("positions.fields.hourlyRate")}
            currency="IDR"
          />
          <SelectField
            control={control}
            name="status"
            label={t("common.columns.status")}
            options={statusOptions}
          />
          <div className="sm:col-span-2">
            <WorkstationRatesEditor control={control} machineOptions={machineOptions.options} machineNameOf={machineOptions.nameOf} />
          </div>
        </>
      )}
    />
  );
}

function WorkstationRatesEditor({
  control,
  machineOptions,
  machineNameOf,
}: {
  control: Control<Values>;
  machineOptions: { value: string; label: string }[];
  machineNameOf: (id: string | null | undefined) => string;
}) {
  const { t } = useTranslation("master");
  const { fields, append, remove } = useFieldArray({ control, name: "workstationRates" });
  return (
    <div className="space-y-3 rounded-[var(--radius-card)] border border-border p-3">
      <div>
        <p className="text-sm font-medium">{t("positions.workstation.title")}</p>
        <p className="text-xs text-muted-foreground">{t("positions.workstation.hint")}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2 pr-4 font-medium">{t("positions.workstation.machine")}</th>
              <th className="pb-2 pr-4 font-medium">{t("positions.fields.hourlyRate")}</th>
              <th className="pb-2" />
            </tr>
          </thead>
          <tbody>
            {fields.map((field, i) => (
              <tr key={field.id} className="border-t border-border align-top">
                <td className="py-2 pr-4">
                  <SelectField control={control} name={`workstationRates.${i}.machineId`} label="" options={machineOptions} />
                  <span className="sr-only">{machineNameOf(field.machineId)}</span>
                </td>
                <td className="py-2 pr-4">
                  <CurrencyField control={control} name={`workstationRates.${i}.hourlyRate`} label="" currency="IDR" />
                </td>
                <td className="py-2 text-right">
                  <Button type="button" size="sm" variant="ghost" onClick={() => remove(i)} aria-label={t("positions.workstation.remove")}>
                    <Trash />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button type="button" size="sm" variant="outline" onClick={() => append({ machineId: machineOptions[0]?.value ?? "", hourlyRate: "0" })}>
        <Plus /> {t("positions.workstation.add")}
      </Button>
    </div>
  );
}
