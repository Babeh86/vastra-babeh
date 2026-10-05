/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, PageShell, SelectField, Status, type DataTableColumn } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { toast } from "sonner";
import { useInventoryLabels, useWarehouseRefs } from "@/features/inventory/lib";
import { useCreateOpname, useOpnames, type Opname } from "../warehouse.api";
import { applyFieldErrors, generalError, OPNAME_TONE, useResetOnOpen } from "../lib";

export function OpnamesPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const labels = useInventoryLabels();
  const canWrite = useHasPermission("warehouse.opname.write");
  const [creating, setCreating] = useState(false);
  const query = useOpnames({ sort: [{ field: "createdAt", direction: "desc" }] });

  const columns = useMemo<DataTableColumn<Opname>[]>(
    () => [
      { id: "number", header: t("columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "where",
        header: t("columns.branchStore"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{refs.branchName(row.original.branchId)}</span>
            <span className="text-xs text-muted-foreground">
              {labels.store(row.original.store)}
              {row.original.categoryId ? ` · ${refs.categoryName(row.original.categoryId)}` : ""}
              {row.original.locationName ? ` · ${row.original.locationName}` : ""}
            </span>
          </div>
        ),
      },
      {
        id: "progress",
        header: t("opname.progress"),
        meta: { align: "end", hideBelow: "sm" },
        cell: ({ row }) => `${row.original.lines.filter((l) => l.countedQty !== null).length} / ${row.original.lines.length}`,
      },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={{ id: row.original.status, label: t(`opname.status.${row.original.status}`), tone: OPNAME_TONE[row.original.status] }} /> },
      {
        id: "created",
        header: t("opname.created"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <DateValue value={row.original.created.at} kind="instant" />
            <span className="text-xs text-muted-foreground">{row.original.created.userName}</span>
          </div>
        ),
      },
    ],
    [t, refs, labels],
  );

  return (
    <PageShell
      title={t("opname.title")}
      action={
        canWrite ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus />
            {t("opname.new")}
          </Button>
        ) : undefined
      }
      showSearch={false}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/warehouse/opname/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("opname.empty"), noRecordsDescription: "" }}
      />
      <NewOpnameModal open={creating} onClose={() => setCreating(false)} onCreated={(id) => navigate(`/warehouse/opname/${id}`)} />
    </PageShell>
  );
}

const schema = z.object({
  branchId: z.string().min(1, "warehouse:errors.required"),
  store: z.enum(["stock", "wip", "fg", "reject"]),
  categoryId: z.string(),
  locationName: z.string(),
});
type Values = z.infer<typeof schema>;

function NewOpnameModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = useTranslation("warehouse");
  const refs = useWarehouseRefs();
  const save = useCreateOpname();
  const form = useForm<Values>({ resolver: zodResolver(schema) as Resolver<Values> });
  useResetOnOpen<Values>(open, form, () => ({ branchId: refs.myBranchId ?? refs.branches[0]?.id ?? "", store: "stock", categoryId: "", locationName: "" }), () => save.reset());
  const branchId = useWatch({ control: form.control, name: "branchId" });
  const branch = refs.branches.find((b) => b.id === branchId);
  const stores = (["stock", "wip", "fg", "reject"] as const).filter((s) => branch?.isProduction || s === "stock" || s === "reject");

  const submit = form.handleSubmit((v) =>
    save.mutate(
      { branchId: v.branchId, store: v.store, categoryId: v.categoryId || undefined, locationName: v.locationName || undefined },
      {
        onSuccess: (row) => {
          toast.success(t("opname.createdToast", { number: row.number, count: row.lines.length }));
          onClose();
          onCreated(row.id);
        },
        onError: (error) => applyFieldErrors(form, error),
      },
    ),
  );

  return (
    <FormModal open={open} onOpenChange={(o) => !o && onClose()} title={t("opname.new")} description={t("opname.newHint")} submitLabel={t("opname.create")} onSubmit={submit} isSubmitting={save.isPending} size="md">
      {generalError(save.error) ? <MessageStrip className="mb-4" tone="danger">{generalError(save.error)}</MessageStrip> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField control={form.control} name="branchId" label={t("fields.branch")} options={refs.branches.map((b) => ({ value: b.id, label: b.name }))} disabled={!!refs.myBranchId} />
        <SelectField control={form.control} name="store" label={t("fields.store")} options={stores.map((s) => ({ value: s, label: t(`inventory:stores.${s}`) }))} />
        <SelectField control={form.control} name="categoryId" label={t("opname.category")} options={[{ value: "", label: t("opname.allCategories") }, ...refs.categories.map((c) => ({ value: c.id, label: c.name }))]} />
        <SelectField
          control={form.control}
          name="locationName"
          label={t("opname.location")}
          options={[{ value: "", label: t("opname.allLocations") }, ...(branch?.locations ?? []).map((l) => ({ value: l.name, label: `${l.code} — ${l.name}` }))]}
        />
      </div>
    </FormModal>
  );
}
