/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { UserCircle } from "@phosphor-icons/react";
import { z } from "zod";
import { SelectField, Status, TextField, UserCell, type DataTableColumn } from "@ozwals/ui";
import { useAuth, useHasPermission } from "@ozwals/auth";
import { branchQueries, roleQueries, userQueries, type User, type UserBody } from "../master.api";
import { MasterListPage, StatusFilter } from "../components/MasterListPage";
import { useOptions, useStatusOptions, zRequired, zStatus } from "../lib/options";
import type { ActiveStatus } from "../lib/crud";

const schema = z.object({
  name: zRequired,
  email: z.string().email("master:errors.emailInvalid"),
  roleId: zRequired,
  branchId: z.string(),
  password: z.string(),
  status: zStatus,
});
type Values = z.infer<typeof schema>;
const empty: Values = { name: "", email: "", roleId: "", branchId: "", password: "", status: "aktif" };

export function UsersPage() {
  const { t } = useTranslation("master");
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const query = userQueries.useList({ q: search, filter: { status }, sort: [{ field: "name", direction: "asc" }] });
  const roles = useOptions(roleQueries.useLookup().data?.rows, false);
  const branches = useOptions(branchQueries.useLookup().data?.rows, false);
  const { options: statusOptions, descriptor } = useStatusOptions();
  const isSuperadmin = me?.permissions.includes("*") ?? false;
  const branchOptions = [{ value: "", label: t("users.allBranches") }, ...branches.options];

  const columns = useMemo<DataTableColumn<User>[]>(
    () => [
      { id: "name", header: t("common.columns.name"), cell: ({ row }) => <UserCell name={row.original.name} role={row.original.email} /> },
      { id: "role", header: t("users.fields.role"), cell: ({ row }) => roles.nameOf(row.original.roleId) },
      { id: "branch", header: t("users.fields.branch"), meta: { hideBelow: "sm" }, cell: ({ row }) => (row.original.branchId ? branches.nameOf(row.original.branchId) : t("users.allBranches")) },
      { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> },
    ],
    [t, roles, branches, descriptor],
  );

  return (
    <MasterListPage<User, Values, UserBody>
      prefix="users"
      icon={UserCircle}
      canWrite={useHasPermission("master.user.write")}
      query={query}
      save={userQueries.useSave()}
      remove={userQueries.useDelete()}
      columns={columns}
      schema={schema}
      emptyValues={empty}
      toValues={(u) => ({ name: u.name, email: u.email, roleId: u.roleId, branchId: u.branchId ?? "", password: "", status: u.status })}
      toBody={(v) => ({ name: v.name, email: v.email, roleId: v.roleId, branchId: v.branchId || null, password: v.password || undefined, status: v.status })}
      nameOf={(u) => u.name}
      search={search}
      onSearchChange={setSearch}
      filterBar={<StatusFilter value={status} onChange={setStatus} />}
      renderFields={(control, _form, editing) => (
        <>
          <TextField control={control} name="name" label={t("common.columns.name")} />
          <TextField control={control} name="email" label={t("users.fields.email")} type="email" />
          <SelectField control={control} name="roleId" label={t("users.fields.role")} options={roles.options} disabled={!isSuperadmin && !!editing} placeholder={t("common.select")} />
          <SelectField control={control} name="branchId" label={t("users.fields.branch")} options={branchOptions} />
          <TextField control={control} name="password" label={t("users.fields.password")} type="password" description={editing ? t("users.passwordKeep") : undefined} />
          <SelectField control={control} name="status" label={t("common.columns.status")} options={statusOptions} />
        </>
      )}
    />
  );
}
