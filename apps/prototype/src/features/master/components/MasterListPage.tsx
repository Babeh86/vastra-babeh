/**
 * Kerangka satu layar master: PageShell + DataTable + FormModal + ConfirmDialog,
 * dengan error 422 ditempel ke field dan 409 sebagai pesan. Layar hanya memberi
 * kolom, field form (render prop), schema, dan hook query. Sengaja tidak lebih
 * dari itu — layar yang bentuknya lain menulis halamannya sendiri.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useForm, type Control, type DefaultValues, type FieldValues, type Path, type Resolver, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ZodType } from "zod";
import { CheckCircle, DownloadSimple, Plus, UploadSimple, type Icon } from "@phosphor-icons/react";
import { Button, DataTable, PageShell, RowActions, type DataTableColumn, type PageShellStatCard, type PageShellTab } from "@ozwals/ui";
import { ConfirmDialog, FormModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Page } from "@/core/api";
import type { ActiveStatus } from "../lib/crud";

export type MasterListPageProps<T extends { id: string; status?: ActiveStatus }, V extends FieldValues, Body> = {
  /** Awalan kunci i18n di namespace `master`, mis. "parts". */
  prefix: string;
  icon: Icon;
  canWrite: boolean;
  query: UseQueryResult<Page<T>>;
  save: UseMutationResult<T, Error, { id?: string; body: Body }>;
  remove: UseMutationResult<void, Error, string>;
  columns: DataTableColumn<T>[];
  schema: ZodType<V, V>;
  emptyValues: V;
  toValues: (row: T) => V;
  toBody: (values: V) => Body;
  renderFields: (control: Control<V>, form: UseFormReturn<V>, editing: T | null) => ReactNode;
  /** Tambahan di luar kerangka: kartu KPI, filter, tab, aksi impor/ekspor. */
  cards?: PageShellStatCard[];
  filterBar?: ReactNode;
  tabs?: PageShellTab[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  onExport?: (rows: T[]) => void;
  onImport?: () => void;
  modalSize?: "md" | "lg" | "xl";
  search: string;
  onSearchChange: (value: string) => void;
  nameOf: (row: T) => string;
  /** Buka form baru saat halaman dibuka (mis. `?new=1`). */
  initialNew?: boolean;
};

export function MasterListPage<T extends { id: string; status?: ActiveStatus }, V extends FieldValues, Body>(
  p: MasterListPageProps<T, V, Body>,
) {
  const { t } = useTranslation("master");
  const [editing, setEditing] = useState<T | "new" | null>(p.initialNew && p.canWrite ? "new" : null);
  const [deleting, setDeleting] = useState<T | null>(null);
  /** Baris yang gagal dihapus karena masih dipakai (409 in_use) → tawarkan nonaktifkan. */
  const [inUse, setInUse] = useState<T | null>(null);
  const rows = useMemo(() => p.query.data?.rows ?? [], [p.query.data]);
  const activeCount = rows.filter((r) => r.status === "aktif").length;

  const columns = useMemo<DataTableColumn<T>[]>(
    () => [
      ...p.columns,
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          p.canWrite ? (
            <RowActions
              menuLabel={t("common.actions.menu")}
              actions={[
                { id: "edit", label: t("common.actions.edit"), onSelect: () => setEditing(row.original) },
                { id: "delete", label: t("common.actions.delete"), destructive: true, onSelect: () => setDeleting(row.original) },
              ]}
            />
          ) : null,
      },
    ],
    [p.columns, p.canWrite, t],
  );

  const cards: PageShellStatCard[] = p.cards ?? [
    { label: t("common.cards.total"), value: String(p.query.data?.pagination?.total ?? rows.length), icon: p.icon },
    { label: t("common.cards.active"), value: String(activeCount), icon: CheckCircle, tone: "success" },
  ];

  return (
    <PageShell
      title={t(`${p.prefix}.title`)}
      action={
        <div className="flex gap-2">
          {p.onExport ? (
            <Button size="sm" variant="outline" onClick={() => p.onExport?.(rows)}>
              <DownloadSimple />
              {t("common.export")}
            </Button>
          ) : null}
          {p.onImport && p.canWrite ? (
            <Button size="sm" variant="outline" onClick={p.onImport}>
              <UploadSimple />
              {t("common.import")}
            </Button>
          ) : null}
          {p.canWrite ? (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus />
              {t(`${p.prefix}.new`)}
            </Button>
          ) : null}
        </div>
      }
      cards={cards}
      tabs={p.tabs}
      activeTab={p.activeTab}
      onTabChange={p.onTabChange}
      searchValue={p.search}
      onSearchChange={p.onSearchChange}
      filterBar={p.filterBar}
    >
      {p.remove.error ? <MessageStrip tone="danger">{p.remove.error.message}</MessageStrip> : null}
      <DataTable
        columns={columns}
        data={rows}
        isLoading={p.query.isPending}
        isError={p.query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => setEditing(row)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t(`${p.prefix}.empty.title`), noRecordsDescription: t("common.empty.description") }}
      />

      <MasterFormModal {...p} editing={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("common.delete.title")}
        description={t("common.delete.description", { name: deleting ? p.nameOf(deleting) : "" })}
        confirmLabel={t("common.actions.delete")}
        tone="danger"
        isPending={p.remove.isPending}
        onConfirm={() =>
          deleting &&
          p.remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t("common.toast.deleted"));
              setDeleting(null);
            },
            onError: (error) => {
              const row = deleting;
              setDeleting(null);
              // 409 in_use → tawarkan nonaktifkan (master yang dipakai tidak boleh dihapus).
              if (error instanceof ApiError && error.status === 409 && error.code.endsWith("_in_use")) {
                setInUse(row);
                return;
              }
              toast.error(error.message);
            },
          })
        }
      />

      <ConfirmDialog
        open={inUse !== null}
        onOpenChange={(open) => !open && setInUse(null)}
        title={t("common.inUse.title")}
        description={t("common.inUse.description", { name: inUse ? p.nameOf(inUse) : "" })}
        confirmLabel={t("common.inUse.deactivate")}
        isPending={p.save.isPending}
        onConfirm={() => {
          if (!inUse) return;
          const body = { ...p.toBody(p.toValues(inUse)), status: "nonaktif" } as unknown as Body;
          p.save.mutate(
            { id: inUse.id, body },
            {
              onSuccess: () => {
                toast.success(t("common.toast.deactivated"));
                setInUse(null);
              },
              onError: (error) => toast.error(error.message),
            },
          );
        }}
      />
    </PageShell>
  );
}

function MasterFormModal<T extends { id: string }, V extends FieldValues, Body>({
  prefix,
  canWrite,
  save,
  schema,
  emptyValues,
  toValues,
  toBody,
  renderFields,
  modalSize = "lg",
  editing,
  onClose,
}: MasterListPageProps<T, V, Body> & { editing: T | "new" | null; onClose: () => void }) {
  const { t } = useTranslation("master");
  const form = useForm<V>({ resolver: zodResolver(schema) as Resolver<V>, defaultValues: emptyValues as DefaultValues<V> });
  const isNew = editing === "new";
  const row = editing && editing !== "new" ? editing : null;

  const { reset } = form;
  useEffect(() => {
    if (editing) reset(editing === "new" ? emptyValues : toValues(editing));
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat modal dibuka saja
  }, [editing, reset]);

  const submit = form.handleSubmit((values) =>
    save.mutate(
      { id: row?.id, body: toBody(values) },
      {
        onSuccess: () => {
          toast.success(isNew ? t("common.toast.created") : t("common.toast.updated"));
          onClose();
        },
        onError: (error) => {
          if (error instanceof ApiError && error.fieldErrors) {
            for (const [field, messages] of Object.entries(error.fieldErrors)) {
              form.setError(field as Path<V>, { message: messages[0] });
            }
          }
        },
      },
    ),
  );

  return (
    <FormModal
      open={editing !== null}
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? t(`${prefix}.new`) : t(`${prefix}.edit`)}
      submitLabel={t("common.save")}
      onSubmit={submit}
      isSubmitting={save.isPending}
      submitDisabled={!canWrite}
      size={modalSize}
    >
      {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? (
        <MessageStrip className="mb-4" tone="danger">
          {save.error.message}
        </MessageStrip>
      ) : null}
      <fieldset disabled={!canWrite} className="grid gap-4 sm:grid-cols-2">
        {renderFields(form.control, form, row)}
      </fieldset>
    </FormModal>
  );
}

/** Tombol filter status aktif/nonaktif yang sama di semua layar master. */
export function StatusFilter({ value, onChange }: { value: "" | ActiveStatus; onChange: (v: "" | ActiveStatus) => void }) {
  const { t } = useTranslation("master");
  return (
    <div className="flex gap-2">
      {(["", "aktif", "nonaktif"] as const).map((s) => (
        <Button key={s || "all"} size="sm" variant={value === s ? "secondary" : "ghost"} onClick={() => onChange(s)}>
          {s ? t(`common.status.${s}`) : t("common.filter.all")}
        </Button>
      ))}
    </div>
  );
}
