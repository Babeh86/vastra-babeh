/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * CONTOH MODUL untuk disalin: list (cari + filter di server), tambah/ubah
 * lewat FormModal, hapus lewat ConfirmDialog. Error 422 dari server
 * ditempelkan ke field-nya; 409 tampil sebagai pesan.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, UsersThree, CheckCircle } from "@phosphor-icons/react";
import {
  Button,
  Code,
  DataTable,
  Money,
  PageShell,
  RowActions,
  SelectField,
  Status,
  TextField,
  CurrencyField,
  type DataTableColumn,
  type StatusDescriptor,
} from "@ozwals/ui";
import { ConfirmDialog, FormModal, MessageStrip } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { ApiError } from "@ozwals/api-client";
import { toast } from "sonner";
import type { Customer, CustomerStatus } from "../customers.api";
import { useCustomersQuery, useDeleteCustomerMutation, useSaveCustomerMutation } from "../customers.queries";
import { customerSchema, emptyCustomer, toBody, toValues, type CustomerValues } from "../customer.schema";

const STATUS_TONE: Record<CustomerStatus, StatusDescriptor["tone"]> = { aktif: "success", nonaktif: "neutral" };

export function CustomersPage() {
  const { t } = useTranslation("customers");
  const statusOf = (s: CustomerStatus): StatusDescriptor => ({ id: s, label: t(`status.${s}`), tone: STATUS_TONE[s] });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | CustomerStatus>("");
  const customers = useCustomersQuery({ q: search, filter: { status }, sort: [{ field: "name", direction: "asc" }] });
  const canWrite = useHasPermission("sales.customer.write");

  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const remove = useDeleteCustomerMutation();

  const rows = useMemo(() => customers.data?.rows ?? [], [customers.data]);
  const activeCount = rows.filter((r) => r.status === "aktif").length;

  const columns = useMemo<DataTableColumn<Customer>[]>(
    () => [
      { id: "code", header: t("columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      {
        id: "name",
        header: t("columns.name"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="text-xs text-muted-foreground">{row.original.email}</span>
          </div>
        ),
      },
      { id: "city", header: t("columns.city"), meta: { hideBelow: "sm" }, cell: ({ row }) => row.original.city ?? "—" },
      {
        id: "creditLimit",
        header: t("columns.creditLimit"),
        meta: { align: "end" },
        cell: ({ row }) => <Money value={row.original.creditLimit} />,
      },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={statusOf(row.original.status)} /> },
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- statusOf derives from t
    [canWrite, t],
  );

  return (
    <PageShell
      title={t("title")}
      action={
        canWrite ? (
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus />
            {t("new")}
          </Button>
        ) : undefined
      }
      cards={[
        { label: t("cards.total"), value: String(customers.data?.rows.length ?? "—"), icon: UsersThree },
        { label: t("cards.active"), value: String(activeCount), icon: CheckCircle, tone: "success" },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
      filterBar={
        <div className="flex gap-2">
          {(["", "aktif", "nonaktif"] as const).map((s) => (
            <Button key={s || "all"} size="sm" variant={status === s ? "secondary" : "ghost"} onClick={() => setStatus(s)}>
              {s ? t(`status.${s}`) : t("filter.all")}
            </Button>
          ))}
        </div>
      }
    >
      {remove.error ? <MessageStrip tone="danger">{remove.error.message}</MessageStrip> : null}
      <DataTable
        columns={columns}
        data={rows}
        isLoading={customers.isPending}
        isError={customers.isError}
        getRowId={(row) => row.id}
        onRowClick={canWrite ? (row) => setEditing(row) : undefined}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("empty.title"), noRecordsDescription: t("empty.description") }}
      />

      <CustomerFormModal editing={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("delete.title")}
        description={t("delete.description", { name: deleting?.name ?? "" })}
        confirmLabel={t("delete.confirm")}
        tone="danger"
        isPending={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t("toast.deleted"));
              setDeleting(null);
            },
            onError: () => setDeleting(null),
          })
        }
      />
    </PageShell>
  );
}

function CustomerFormModal({ editing, onClose }: { editing: Customer | "new" | null; onClose: () => void }) {
  const { t } = useTranslation("customers");
  const save = useSaveCustomerMutation();
  const form = useForm<CustomerValues>({
    resolver: zodResolver(customerSchema) as Resolver<CustomerValues>,
    defaultValues: emptyCustomer,
  });
  const isNew = editing === "new";

  const { reset } = form;
  useEffect(() => {
    if (editing) reset(editing === "new" ? emptyCustomer : toValues(editing));
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat modal dibuka saja
  }, [editing, reset]);

  const submit = form.handleSubmit((values) =>
    save.mutate(
      { id: isNew || !editing ? undefined : editing.id, body: toBody(values) },
      {
        onSuccess: () => {
          toast.success(isNew ? t("toast.created") : t("toast.updated"));
          onClose();
        },
        onError: (error) => {
          // 422 dari server → pesan di bawah field yang bersangkutan.
          if (error instanceof ApiError && error.fieldErrors) {
            for (const [field, messages] of Object.entries(error.fieldErrors)) {
              form.setError(field as keyof CustomerValues, { message: messages[0] });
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
      title={isNew ? t("new") : t("edit")}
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
        <TextField control={form.control} name="code" label={t("fields.code")} placeholder="CUST-001" />
        <TextField control={form.control} name="name" label={t("fields.name")} />
        <TextField control={form.control} name="email" label={t("fields.email")} type="email" />
        <TextField control={form.control} name="phone" label={t("fields.phone")} />
        <TextField control={form.control} name="city" label={t("fields.city")} />
        <CurrencyField control={form.control} name="creditLimit" label={t("fields.creditLimit")} currency="IDR" />
        <SelectField
          control={form.control}
          name="status"
          label={t("fields.status")}
          options={[
            { value: "aktif", label: t("status.aktif") },
            { value: "nonaktif", label: t("status.nonaktif") },
          ]}
        />
      </div>
    </FormModal>
  );
}
