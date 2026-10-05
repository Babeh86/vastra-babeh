/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Peran = nama + daftar izin yang dicentang, dikelompokkan per domain.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "@phosphor-icons/react";
import { z } from "zod";
import { Badge, Checkbox, Code, SelectField, Status, TextField, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { listPermissions, roleQueries, type Role, type RoleBody } from "../master.api";
import { MasterListPage } from "../components/MasterListPage";
import { useStatusOptions, zRequired, zStatus } from "../lib/options";

const schema = z.object({ code: zRequired.max(30), name: zRequired, permissions: z.array(z.string()), status: zStatus });
type Values = z.infer<typeof schema>;
const empty: Values = { code: "", name: "", permissions: [], status: "aktif" };

export function RolesPage() {
  const { t } = useTranslation("master");
  const [search, setSearch] = useState("");
  const query = roleQueries.useList({ q: search, sort: [{ field: "name", direction: "asc" }] });
  const catalog = useQuery({ queryKey: ["master-permissions"], queryFn: listPermissions, staleTime: Infinity });
  const { options: statusOptions, descriptor } = useStatusOptions();

  const columns = useMemo<DataTableColumn<Role>[]>(
    () => [
      { id: "code", header: t("common.columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      {
        id: "name",
        header: t("common.columns.name"),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium">{row.original.name}</span>
            {row.original.builtIn ? <Badge variant="neutral">{t("roles.builtIn")}</Badge> : null}
          </div>
        ),
      },
      {
        id: "permissions",
        header: t("roles.columns.permissions"),
        meta: { align: "end" },
        cell: ({ row }) => (row.original.permissions.includes("*") ? t("roles.all") : String(row.original.permissions.length)),
      },
      { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> },
    ],
    [t, descriptor],
  );

  return (
    <MasterListPage<Role, Values, RoleBody>
      prefix="roles"
      icon={ShieldCheck}
      canWrite={useHasPermission("master.role.write")}
      query={query}
      save={roleQueries.useSave()}
      remove={roleQueries.useDelete()}
      columns={columns}
      schema={schema}
      emptyValues={empty}
      toValues={(r) => ({ code: r.code, name: r.name, permissions: r.permissions, status: r.status })}
      toBody={(v) => v}
      nameOf={(r) => r.name}
      search={search}
      onSearchChange={setSearch}
      modalSize="xl"
      renderFields={(control, form) => {
        const selected = form.watch("permissions");
        const all = selected.includes("*");
        const toggle = (codes: string[], on: boolean) => {
          const next = new Set(selected.filter((c) => c !== "*"));
          codes.forEach((c) => (on ? next.add(c) : next.delete(c)));
          form.setValue("permissions", [...next], { shouldDirty: true });
        };
        return (
          <>
            <TextField control={control} name="code" label={t("common.columns.code")} placeholder="sales" />
            <TextField control={control} name="name" label={t("common.columns.name")} />
            <SelectField control={control} name="status" label={t("common.columns.status")} options={statusOptions} />
            <label className="flex items-center gap-2 self-end text-sm">
              <Checkbox checked={all} onCheckedChange={(v) => form.setValue("permissions", v ? ["*"] : [], { shouldDirty: true })} />
              {t("roles.grantAll")}
            </label>
            <div className="sm:col-span-2">
              <span className="text-sm font-medium">{t("roles.columns.permissions")}</span>
              <div className={`mt-2 grid gap-3 sm:grid-cols-2 ${all ? "pointer-events-none opacity-50" : ""}`}>
                {(catalog.data ?? []).map((group) => {
                  const checked = group.codes.filter((c) => selected.includes(c)).length;
                  return (
                    <div key={group.domain} className="rounded-[var(--radius-card)] border border-border p-3">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <Checkbox
                          checked={checked === group.codes.length ? true : checked > 0 ? "indeterminate" : false}
                          onCheckedChange={(v) => toggle(group.codes, v === true)}
                        />
                        {t(`roles.domains.${group.domain}`, { defaultValue: group.domain })}
                      </label>
                      <div className="mt-2 grid gap-1 pl-6">
                        {group.codes.map((code) => (
                          <label key={code} className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Checkbox checked={selected.includes(code)} onCheckedChange={(v) => toggle([code], v === true)} />
                            <span className="font-mono">{code}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              {form.formState.errors.permissions?.message ? <p className="mt-1 text-xs text-danger">{form.formState.errors.permissions.message}</p> : null}
            </div>
          </>
        );
      }}
    />
  );
}
