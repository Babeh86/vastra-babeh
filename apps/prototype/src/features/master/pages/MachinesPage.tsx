/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Cpu } from "@phosphor-icons/react";
import { z } from "zod";
import { Code, CurrencyField, Money, NumberField, Percent, SelectField, Status, TextField, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { branchQueries, machineQueries, type Machine, type MachineBody } from "../master.api";
import { MasterListPage, StatusFilter } from "../components/MasterListPage";
import { useOptions, useStatusOptions, zDecimal, zRequired, zStatus } from "../lib/options";
import type { ActiveStatus } from "../lib/crud";

const schema = z.object({
  code: zRequired.max(20),
  name: zRequired,
  type: z.enum(["machine", "workstation"]),
  branchId: zRequired,
  hoursPerDay: z.number({ message: "master:errors.numberInvalid" }).min(1).max(24),
  workDaysPerMonth: z.number({ message: "master:errors.numberInvalid" }).min(1).max(31),
  oeePct: z.number({ message: "master:errors.numberInvalid" }).min(0).max(100),
  hourlyRate: zDecimal,
  status: zStatus,
});
type Values = z.infer<typeof schema>;

export function MachinesPage() {
  const { t } = useTranslation("master");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const query = machineQueries.useList({ q: search, filter: { status }, sort: [{ field: "code", direction: "asc" }] });
  const branchRows = branchQueries.useLookup().data?.rows;
  const branches = useOptions(branchRows?.filter((b) => b.isProduction), false);
  const allBranches = useOptions(branchRows, false);
  const { options: statusOptions, descriptor } = useStatusOptions();
  const typeOptions = [
    { value: "machine", label: t("machines.type.machine") },
    { value: "workstation", label: t("machines.type.workstation") },
  ];
  const empty = useMemo<Values>(
    () => ({ code: "", name: "", type: "machine", branchId: branches.options[0]?.value ?? "", hoursPerDay: 7, workDaysPerMonth: 22, oeePct: 80, hourlyRate: "0", status: "aktif" }),
    [branches.options],
  );

  const columns = useMemo<DataTableColumn<Machine>[]>(
    () => [
      { id: "code", header: t("common.columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      {
        id: "name",
        header: t("common.columns.name"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="text-xs text-muted-foreground">{t(`machines.type.${row.original.type}`)} · {allBranches.nameOf(row.original.branchId)}</span>
          </div>
        ),
      },
      { id: "capacity", header: t("machines.columns.capacity"), meta: { align: "end", hideBelow: "md" }, cell: ({ row }) => t("machines.capacityValue", { hours: row.original.hoursPerDay * row.original.workDaysPerMonth }) },
      { id: "oee", header: t("machines.fields.oeePct"), meta: { align: "end", hideBelow: "sm" }, cell: ({ row }) => <Percent value={String(row.original.oeePct)} decimals={0} /> },
      { id: "rate", header: t("machines.fields.hourlyRate"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.hourlyRate} /> },
      { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> },
    ],
    [t, allBranches, descriptor],
  );

  return (
    <MasterListPage<Machine, Values, MachineBody>
      prefix="machines"
      icon={Cpu}
      canWrite={useHasPermission("master.machine.write")}
      query={query}
      save={machineQueries.useSave()}
      remove={machineQueries.useDelete()}
      columns={columns}
      schema={schema}
      emptyValues={empty}
      toValues={(m) => ({ code: m.code, name: m.name, type: m.type, branchId: m.branchId, hoursPerDay: m.hoursPerDay, workDaysPerMonth: m.workDaysPerMonth, oeePct: m.oeePct, hourlyRate: m.hourlyRate, status: m.status })}
      toBody={(v) => v}
      nameOf={(m) => m.name}
      search={search}
      onSearchChange={setSearch}
      filterBar={<StatusFilter value={status} onChange={setStatus} />}
      renderFields={(control) => (
        <>
          <TextField control={control} name="code" label={t("common.columns.code")} placeholder="LSR-01" />
          <TextField control={control} name="name" label={t("common.columns.name")} />
          <SelectField control={control} name="type" label={t("machines.fields.type")} options={typeOptions} />
          <SelectField control={control} name="branchId" label={t("machines.fields.branch")} options={branches.options} />
          <NumberField control={control} name="hoursPerDay" label={t("machines.fields.hoursPerDay")} min={1} max={24} suffix={t("machines.hoursSuffix")} />
          <NumberField control={control} name="workDaysPerMonth" label={t("machines.fields.workDaysPerMonth")} min={1} max={31} suffix={t("common.daysSuffix")} />
          <NumberField control={control} name="oeePct" label={t("machines.fields.oeePct")} min={0} max={100} suffix="%" />
          <CurrencyField control={control} name="hourlyRate" label={t("machines.fields.hourlyRate")} currency="IDR" />
          <SelectField control={control} name="status" label={t("common.columns.status")} options={statusOptions} />
        </>
      )}
    />
  );
}
