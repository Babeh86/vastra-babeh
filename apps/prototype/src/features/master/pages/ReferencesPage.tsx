/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Tabel kecil (UoM, kategori part, jenis material) dalam satu layar bertab.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ListBullets } from "@phosphor-icons/react";
import { z } from "zod";
import { Code, SelectField, Status, TextField, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { referenceQueries, type Reference, type ReferenceBody, type ReferenceKind } from "../master.api";
import { MasterListPage } from "../components/MasterListPage";
import { useStatusOptions, zRequired, zStatus } from "../lib/options";

const schema = z.object({ code: zRequired.max(20), name: zRequired, status: zStatus });
type Values = z.infer<typeof schema>;
const empty: Values = { code: "", name: "", status: "aktif" };
const KINDS: ReferenceKind[] = ["uom", "categories", "materials"];

export function ReferencesPage() {
  const { t } = useTranslation("master");
  const [kind, setKind] = useState<ReferenceKind>("uom");
  const [search, setSearch] = useState("");
  const q = referenceQueries[kind];
  const query = q.useList({ q: search, sort: [{ field: "code", direction: "asc" }] });
  const { options: statusOptions, descriptor } = useStatusOptions();

  const columns = useMemo<DataTableColumn<Reference>[]>(
    () => [
      { id: "code", header: t("common.columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      { id: "name", header: t("common.columns.name"), cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
      { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> },
    ],
    [t, descriptor],
  );

  return (
    <MasterListPage<Reference, Values, ReferenceBody>
      key={kind}
      prefix={`references.${kind}`}
      icon={ListBullets}
      canWrite={useHasPermission("master.reference.write")}
      query={query}
      save={q.useSave()}
      remove={q.useDelete()}
      columns={columns}
      schema={schema}
      emptyValues={empty}
      toValues={(r) => ({ code: r.code, name: r.name, status: r.status })}
      toBody={(v) => v}
      nameOf={(r) => r.name}
      search={search}
      onSearchChange={setSearch}
      tabs={KINDS.map((k) => ({ id: k, label: t(`references.${k}.title`) }))}
      activeTab={kind}
      onTabChange={(id) => setKind(id as ReferenceKind)}
      modalSize="md"
      renderFields={(control) => (
        <>
          <TextField control={control} name="code" label={t("common.columns.code")} />
          <TextField control={control} name="name" label={t("common.columns.name")} />
          <SelectField control={control} name="status" label={t("common.columns.status")} options={statusOptions} />
        </>
      )}
    />
  );
}
