/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Wrench } from "@phosphor-icons/react";
import { z } from "zod";
import { Code, CurrencyField, Money, SelectField, Status, TextField, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { referenceQueries, serviceQueries, type Service, type ServiceBody } from "../master.api";
import { MasterListPage, StatusFilter } from "../components/MasterListPage";
import { useOptions, useStatusOptions, zDecimal, zRequired, zStatus } from "../lib/options";
import type { ActiveStatus } from "../lib/crud";

const schema = z.object({ code: zRequired.max(20), name: zRequired, uomId: zRequired, price: zDecimal, status: zStatus });
type Values = z.infer<typeof schema>;
const empty: Values = { code: "", name: "", uomId: "", price: "0", status: "aktif" };

export function ServicesPage() {
  const { t } = useTranslation("master");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const query = serviceQueries.useList({ q: search, filter: { status }, sort: [{ field: "code", direction: "asc" }] });
  const uoms = useOptions(referenceQueries.uom.useLookup().data?.rows, false);
  const { options: statusOptions, descriptor } = useStatusOptions();

  const columns = useMemo<DataTableColumn<Service>[]>(
    () => [
      { id: "code", header: t("services.columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      { id: "name", header: t("services.columns.name"), cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
      { id: "uom", header: t("services.columns.uom"), meta: { hideBelow: "sm" }, cell: ({ row }) => uoms.codeOf(row.original.uomId) },
      { id: "price", header: t("services.columns.price"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.price} /> },
      { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> },
    ],
    [t, uoms, descriptor],
  );

  return (
    <MasterListPage<Service, Values, ServiceBody>
      prefix="services"
      icon={Wrench}
      canWrite={useHasPermission("master.service.write")}
      query={query}
      save={serviceQueries.useSave()}
      remove={serviceQueries.useDelete()}
      columns={columns}
      schema={schema}
      emptyValues={empty}
      toValues={(s) => ({ code: s.code, name: s.name, uomId: s.uomId, price: s.price, status: s.status })}
      toBody={(v) => v}
      nameOf={(s) => s.name}
      search={search}
      onSearchChange={setSearch}
      filterBar={<StatusFilter value={status} onChange={setStatus} />}
      renderFields={(control) => (
        <>
          <TextField control={control} name="code" label={t("services.fields.code")} placeholder="JS-001" />
          <TextField control={control} name="name" label={t("services.fields.name")} />
          <SelectField control={control} name="uomId" label={t("services.fields.uom")} options={uoms.options} placeholder={t("common.select")} />
          <CurrencyField control={control} name="price" label={t("services.fields.price")} currency="IDR" />
          <SelectField control={control} name="status" label={t("common.columns.status")} options={statusOptions} />
        </>
      )}
    />
  );
}
