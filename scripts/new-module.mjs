#!/usr/bin/env node
/**
 * Scaffold a complete CRUD module that follows every convention in AGENTS.md,
 * registered and runnable immediately (no restart needed with `pnpm dev`).
 *
 *   pnpm new:module suppliers --id "Pemasok" --en "Suppliers"
 *   pnpm new:module warehouse-bins --id "Rak gudang" --en "Warehouse bins" --icon Package
 *
 * Creates:
 *   features/<name>/<name>.api.ts       contract + client (list/get/create/update/delete)
 *   features/<name>/<name>.queries.ts   TanStack Query hooks
 *   features/<name>/<name>.schema.ts    zod schema (messages are i18n keys)
 *   features/<name>/pages/<Name>Page.tsx list + form modal + delete
 *   mocks/<name>.mock.ts                collection, faker seed, CRUD handlers (bilingual errors)
 *   locales/{en,id}/<name>.json
 * Registers: core/i18n.ts, mocks/index.ts, app/router.tsx, app/navigation.tsx, locales/*\/app.json
 *
 * Fields are a generic starting set (code, name, status, notes) — edit them
 * after generating. Then: `pnpm check`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const name = args[0];
const opt = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) {
  console.error('Usage: pnpm new:module <kebab-name> --id "Label ID" --en "Label EN" [--icon PhosphorIcon]');
  process.exit(1);
}
const labelId = opt("--id") ?? name;
const labelEn = opt("--en") ?? name;
const icon = opt("--icon") ?? "Folders";

const camel = name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const Pascal = camel[0].toUpperCase() + camel.slice(1);
const ns = camel; // i18n namespace
const perm = `${camel}.record`;
const APP = fileURLToPath(new URL("../apps/prototype/src/", import.meta.url));
const feature = join(APP, "features", name);

if (existsSync(feature)) {
  console.error(`✖ features/${name} already exists`);
  process.exit(1);
}

const write = (rel, content) => {
  const p = join(APP, rel);
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, content);
  console.log(`  + ${rel}`);
};
const insert = (rel, marker, text) => {
  const p = join(APP, rel);
  const src = readFileSync(p, "utf8");
  const re = new RegExp(`^([ \\t]*)(\\{/\\* )?(// )?${marker.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`, "m");
  const m = src.match(re);
  if (!m) throw new Error(`marker "${marker}" not found in ${rel}`);
  const indent = m[1];
  const lines = text
    .split("\n")
    .map((l) => indent + l)
    .join("\n");
  writeFileSync(p, src.replace(m[0], `${lines}\n${m[0]}`));
  console.log(`  ~ ${rel}`);
};

// ── features ────────────────────────────────────────────────────────────────

write(
  `features/${name}/${name}.api.ts`,
  `/**
 * KONTRAK + CLIENT modul ${labelId}.
 *
 *   GET    /${name}?q=&status=          → ${Pascal}[]
 *   GET    /${name}/{id}                → ${Pascal}
 *   POST   /${name}       ${Pascal}Body → 201 ${Pascal} | 422 fieldErrors
 *   PUT    /${name}/{id}  ${Pascal}Body → ${Pascal} | 422
 *   DELETE /${name}/{id}                → 204
 */
import { client, toQueryString } from "@/core/api";

export type ${Pascal}Status = "active" | "inactive";

export type ${Pascal} = {
  id: string;
  code: string;
  name: string;
  status: ${Pascal}Status;
  notes?: string;
  createdAt: string;
};

export type ${Pascal}Body = Omit<${Pascal}, "id" | "createdAt">;

const BASE = "/${name}";

export const list${Pascal} = (q: { q?: string; status?: string } = {}) =>
  client.get<${Pascal}[]>(\`\${BASE}\${toQueryString({ q: q.q, filter: q.status ? { status: q.status } : {} })}\`);
export const get${Pascal} = (id: string) => client.get<${Pascal}>(\`\${BASE}/\${id}\`);
export const create${Pascal} = (body: ${Pascal}Body) => client.post<${Pascal}>(BASE, body);
export const update${Pascal} = (id: string, body: ${Pascal}Body) => client.put<${Pascal}>(\`\${BASE}/\${id}\`, body);
export const delete${Pascal} = (id: string) => client.delete<void>(\`\${BASE}/\${id}\`);
`,
);

write(
  `features/${name}/${name}.queries.ts`,
  `import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./${name}.api";

const keys = { all: ["${name}"] as const, list: (q: object) => ["${name}", "list", q] as const };

export const use${Pascal}List = (q: { q?: string; status?: string }) =>
  useQuery({ queryKey: keys.list(q), queryFn: () => api.list${Pascal}(q), placeholderData: keepPreviousData });

export function useSave${Pascal}() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: api.${Pascal}Body }) => (id ? api.update${Pascal}(id, body) : api.create${Pascal}(body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useDelete${Pascal}() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: api.delete${Pascal}, onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }) });
}
`,
);

write(
  `features/${name}/${name}.schema.ts`,
  `import { z } from "zod";
import type { ${Pascal}, ${Pascal}Body } from "./${name}.api";

export const ${camel}Schema = z.object({
  code: z.string().min(1, "${ns}:errors.required").max(20),
  name: z.string().min(1, "${ns}:errors.required"),
  status: z.enum(["active", "inactive"]),
  notes: z.string(),
});

export type ${Pascal}Values = z.infer<typeof ${camel}Schema>;

export const empty${Pascal}: ${Pascal}Values = { code: "", name: "", status: "active", notes: "" };

export const toValues = (r: ${Pascal}): ${Pascal}Values => ({ code: r.code, name: r.name, status: r.status, notes: r.notes ?? "" });

export const toBody = (v: ${Pascal}Values): ${Pascal}Body => ({ ...v, notes: v.notes || undefined });
`,
);

write(
  `features/${name}/pages/${Pascal}Page.tsx`,
  `/**
 * @floorplan P-02
 * @reference /design/floorplans/list-report
 *
 * ${labelId} — dibuat oleh \`pnpm new:module\`. Sesuaikan field di
 * ${name}.api.ts / ${name}.schema.ts / mocks/${name}.mock.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus } from "@phosphor-icons/react";
import { Button, Code, DataTable, PageShell, RowActions, SelectField, StatusBadge, TextField, type DataTableColumn } from "@ozwals/ui";
import { ConfirmDialog, FormModal, MessageStrip } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { ApiError } from "@ozwals/api-client";
import type { ${Pascal} } from "../${name}.api";
import { use${Pascal}List, useDelete${Pascal}, useSave${Pascal} } from "../${name}.queries";
import { ${camel}Schema, empty${Pascal}, toBody, toValues, type ${Pascal}Values } from "../${name}.schema";

export function ${Pascal}Page() {
  const { t } = useTranslation("${ns}");
  const [search, setSearch] = useState("");
  const list = use${Pascal}List({ q: search });
  const canWrite = useHasPermission("${perm}.write");
  const [editing, setEditing] = useState<${Pascal} | "new" | null>(null);
  const [deleting, setDeleting] = useState<${Pascal} | null>(null);
  const remove = useDelete${Pascal}();
  const rows = useMemo(() => list.data ?? [], [list.data]);

  const columns = useMemo<DataTableColumn<${Pascal}>[]>(
    () => [
      { id: "code", header: t("fields.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      { id: "name", header: t("fields.name"), cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
      {
        id: "status",
        header: t("fields.status"),
        cell: ({ row }) => <StatusBadge label={t(\`status.\${row.original.status}\`)} tone={row.original.status === "active" ? "success" : "neutral"} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          canWrite ? (
            <RowActions
              menuLabel={t("actions.menu")}
              actions={[
                { id: "edit", label: t("actions.edit"), onSelect: () => setEditing(row.original) },
                { id: "delete", label: t("actions.delete"), destructive: true, onSelect: () => setDeleting(row.original) },
              ]}
            />
          ) : null,
      },
    ],
    [canWrite, t],
  );

  return (
    <PageShell
      title={t("title")}
      action={
        canWrite ? (
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus /> {t("new")}
          </Button>
        ) : undefined
      }
      searchValue={search}
      onSearchChange={setSearch}
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={list.isPending}
        isError={list.isError}
        getRowId={(r) => r.id}
        onRowClick={canWrite ? (r) => setEditing(r) : undefined}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("empty.title"), noRecordsDescription: t("empty.description") }}
      />
      <${Pascal}FormModal editing={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("delete.title")}
        description={t("delete.description", { name: deleting?.name ?? "" })}
        confirmLabel={t("actions.delete")}
        tone="danger"
        isPending={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t("toast.deleted"));
              setDeleting(null);
            },
          })
        }
      />
    </PageShell>
  );
}

function ${Pascal}FormModal({ editing, onClose }: { editing: ${Pascal} | "new" | null; onClose: () => void }) {
  const { t } = useTranslation("${ns}");
  const save = useSave${Pascal}();
  const form = useForm<${Pascal}Values>({ resolver: zodResolver(${camel}Schema) as Resolver<${Pascal}Values>, defaultValues: empty${Pascal} });
  const isNew = editing === "new";
  const { reset } = form;

  useEffect(() => {
    if (editing) reset(editing === "new" ? empty${Pascal} : toValues(editing));
  }, [editing, reset]);

  const submit = form.handleSubmit((values) =>
    save.mutate(
      { id: isNew || !editing ? undefined : editing.id, body: toBody(values) },
      {
        onSuccess: () => {
          toast.success(t(isNew ? "toast.created" : "toast.updated"));
          onClose();
        },
        onError: (error) => {
          if (error instanceof ApiError && error.fieldErrors) {
            for (const [field, messages] of Object.entries(error.fieldErrors)) form.setError(field as keyof ${Pascal}Values, { message: messages[0] });
          }
        },
      },
    ),
  );

  return (
    <FormModal
      open={editing !== null}
      onOpenChange={(open) => !open && onClose()}
      title={t(isNew ? "new" : "edit")}
      submitLabel={t("save")}
      onSubmit={submit}
      isSubmitting={save.isPending}
    >
      {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? (
        <MessageStrip className="mb-4" tone="danger">
          {save.error.message}
        </MessageStrip>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField control={form.control} name="code" label={t("fields.code")} />
        <TextField control={form.control} name="name" label={t("fields.name")} />
        <SelectField
          control={form.control}
          name="status"
          label={t("fields.status")}
          options={[
            { value: "active", label: t("status.active") },
            { value: "inactive", label: t("status.inactive") },
          ]}
        />
        <TextField control={form.control} name="notes" label={t("fields.notes")} />
      </div>
    </FormModal>
  );
}
`,
);

// ── mock ────────────────────────────────────────────────────────────────────

write(
  `mocks/${name}.mock.ts`,
  `/** Backend palsu untuk /${name} — dibuat oleh \`pnpm new:module\`. Aturan bisnis ditegakkan di sini. */
import { faker } from "@faker-js/faker/locale/id_ID";
import { createCollection, created, http, invalid, noContent, notFound, ok, readListQuery, requireAuth, say, type Say } from "@ozwals/mock-server";

type Row = { id: string; code: string; name: string; status: "active" | "inactive"; notes?: string; createdAt: string };

function seed(): Row[] {
  faker.seed(${[...name].reduce((s, c) => s + c.charCodeAt(0), 0)});
  return Array.from({ length: 24 }, (_, i) => ({
    id: \`${camel}-\${i + 1}\`,
    code: \`${name.slice(0, 3).toUpperCase()}-\${String(i + 1).padStart(3, "0")}\`,
    name: faker.company.name(),
    status: i % 6 === 5 ? "inactive" : "active",
    notes: i % 3 === 0 ? faker.lorem.sentence() : undefined,
    createdAt: faker.date.past({ years: 1 }).toISOString(),
  }));
}

const rows = createCollection<Row>("${name}", seed, { searchFields: ["code", "name"], idPrefix: "${camel}" });

function validate(s: Say, body: Partial<Row>, selfId?: string) {
  const errors: Record<string, string[]> = {};
  if (!body.code?.trim()) errors.code = [s("Kode wajib diisi.", "Code is required.")];
  if (!body.name?.trim()) errors.name = [s("Nama wajib diisi.", "Name is required.")];
  if (!errors.code && rows.all().some((r) => r.code === body.code && r.id !== selfId)) errors.code = [s(\`Kode \${body.code} sudah dipakai.\`, \`Code \${body.code} is already in use.\`)];
  return Object.keys(errors).length ? invalid(errors) : null;
}

export function ${camel}Handlers(base: string) {
  const url = \`\${base}/${name}\`;
  const read = "${perm}.read";
  const write = "${perm}.write";
  return [
    http.get(url, ({ request }) => {
      const g = requireAuth(request, read);
      return g.response ?? ok(rows.list({ ...readListQuery(request), sort: "code:asc" }).rows);
    }),
    http.get(\`\${url}/:id\`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, read);
      if (g.response) return g.response;
      const row = rows.find(String(params.id));
      return row ? ok(row) : notFound(s("Data tidak ditemukan.", "Record not found."));
    }),
    http.post(url, async ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, write);
      if (g.response) return g.response;
      const body = (await request.json()) as Partial<Row>;
      return validate(s, body) ?? created(rows.insert({ ...(body as Row), createdAt: new Date().toISOString() }));
    }),
    http.put(\`\${url}/:id\`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, write);
      if (g.response) return g.response;
      const id = String(params.id);
      if (!rows.find(id)) return notFound(s("Data tidak ditemukan.", "Record not found."));
      const body = (await request.json()) as Partial<Row>;
      return validate(s, body, id) ?? ok(rows.update(id, body));
    }),
    http.delete(\`\${url}/:id\`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, write);
      if (g.response) return g.response;
      return rows.remove(String(params.id)) ? noContent() : notFound(s("Data tidak ditemukan.", "Record not found."));
    }),
  ];
}
`,
);

// ── locales ─────────────────────────────────────────────────────────────────

const locale = (l) => ({
  title: l === "en" ? labelEn : labelId,
  new: l === "en" ? "New" : "Baru",
  edit: l === "en" ? "Edit" : "Ubah",
  save: l === "en" ? "Save" : "Simpan",
  fields: l === "en" ? { code: "Code", name: "Name", status: "Status", notes: "Notes" } : { code: "Kode", name: "Nama", status: "Status", notes: "Catatan" },
  status: l === "en" ? { active: "Active", inactive: "Inactive" } : { active: "Aktif", inactive: "Nonaktif" },
  actions: l === "en" ? { menu: "Actions", edit: "Edit", delete: "Delete" } : { menu: "Aksi", edit: "Ubah", delete: "Hapus" },
  empty: l === "en" ? { title: "No records yet", description: "Add the first record." } : { title: "Belum ada data", description: "Tambahkan data pertama." },
  delete: l === "en" ? { title: "Delete record?", description: "{{name}} will be permanently deleted." } : { title: "Hapus data?", description: "{{name}} akan dihapus permanen." },
  toast: l === "en" ? { created: "Record added", updated: "Changes saved", deleted: "Record deleted" } : { created: "Data ditambahkan", updated: "Perubahan disimpan", deleted: "Data dihapus" },
  errors: l === "en" ? { required: "Required" } : { required: "Wajib diisi" },
});
for (const l of ["en", "id"]) {
  write(`locales/${l}/${name}.json`, JSON.stringify(locale(l), null, 2) + "\n");
  const appJson = join(APP, `locales/${l}/app.json`);
  const app = JSON.parse(readFileSync(appJson, "utf8"));
  app.nav[camel] = l === "en" ? labelEn : labelId;
  writeFileSync(appJson, JSON.stringify(app, null, 2) + "\n");
  console.log(`  ~ locales/${l}/app.json`);
}

// ── registration ────────────────────────────────────────────────────────────

insert("core/i18n.ts", "new:module imports", `import ${camel}En from "../locales/en/${name}.json";\nimport ${camel}Id from "../locales/id/${name}.json";`);
insert("core/i18n.ts", "new:module en", `${camel}: ${camel}En,`);
insert("core/i18n.ts", "new:module id", `${camel}: ${camel}Id,`);
insert("mocks/index.ts", "new:module imports", `import { ${camel}Handlers } from "./${name}.mock";`);
insert("mocks/index.ts", "new:module handlers", `...${camel}Handlers(base),`);
insert("app/router.tsx", "new:module pages", `const ${Pascal}Page = page(() => import("../features/${name}/pages/${Pascal}Page"), "${Pascal}Page");`);
insert("app/router.tsx", "new:module routes", `<Route path="${name}" element={<${Pascal}Page />} />`);
insert("app/navigation.tsx", "new:module nav", `{ id: "${name}", label: "app:nav.${camel}", path: "/${name}", icon: "${icon}", permission: "${perm}.read" },`);

// Make sure the icon is imported and present in the icon map.
{
  const navPath = join(APP, "app/navigation.tsx");
  let nav = readFileSync(navPath, "utf8");
  const imp = nav.match(/import \{([^}]*)\} from "@phosphor-icons\/react";/);
  const map = nav.match(/const icons: Record<string, Icon> = \{([^}]*)\};/);
  if (imp && map && !imp[1].split(",").map((x) => x.trim()).includes(icon)) {
    nav = nav.replace(imp[0], imp[0].replace("{", `{ ${icon},`));
    nav = nav.replace(map[0], map[0].replace("= {", `= { ${icon},`));
    writeFileSync(navPath, nav);
    console.log(`  ~ app/navigation.tsx (icon ${icon})`);
  }
}

console.log(`\n✓ /${name} ready. Admin sees it (permission "${perm}.*"). Next: edit fields, then pnpm check`);
