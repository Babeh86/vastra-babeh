/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Customer dan Supplier berbagi bentuk mitra (kode, NPWP, alamat, kontak, termin);
 * bedanya hanya satu field (limit kredit vs lead time) dan endpoint-nya.
 */
import { useMemo, useState } from "react";
import type { Control, Path } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Truck, UsersThree } from "@phosphor-icons/react";
import { z } from "zod";
import { Code, CurrencyField, Money, NumberField, SelectField, Status, TextField, TextareaField, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { downloadCsv } from "@ozwals/utils";
import { customerApi, customerQueries, supplierApi, supplierQueries, type Customer, type CustomerBody, type Supplier, type SupplierBody } from "../master.api";
import { MasterListPage, StatusFilter } from "../components/MasterListPage";
import { CsvImportDialog } from "../components/CsvImportDialog";
import { useStatusOptions, zDecimal, zEmailOptional, zInt, zRequired, zStatus } from "../lib/options";
import type { ActiveStatus } from "../lib/crud";

const partnerSchema = z.object({
  code: zRequired.max(20),
  name: zRequired,
  npwp: z.string(),
  address: z.string(),
  city: z.string(),
  phone: z.string(),
  email: zEmailOptional,
  contactName: z.string(),
  paymentTermDays: zInt,
  status: zStatus,
});
const customerSchema = partnerSchema.extend({ creditLimit: zDecimal });
const supplierSchema = partnerSchema.extend({ leadTimeDays: zInt });
type CustomerValues = z.infer<typeof customerSchema>;
type SupplierValues = z.infer<typeof supplierSchema>;

const emptyPartner = { code: "", name: "", npwp: "", address: "", city: "", phone: "", email: "", contactName: "", paymentTermDays: 30, status: "aktif" as const };
const blank = (s?: string) => s || undefined;
const partnerBody = <V extends z.infer<typeof partnerSchema>>(v: V) => ({
  ...v,
  npwp: blank(v.npwp), address: blank(v.address), city: blank(v.city), phone: blank(v.phone), email: blank(v.email), contactName: blank(v.contactName),
});
const partnerValues = (p: Customer | Supplier) => ({
  code: p.code, name: p.name, npwp: p.npwp ?? "", address: p.address ?? "", city: p.city ?? "", phone: p.phone ?? "", email: p.email ?? "",
  contactName: p.contactName ?? "", paymentTermDays: p.paymentTermDays, status: p.status,
});

/** Kolom & field yang sama untuk kedua mitra. */
function usePartnerParts<T extends Customer | Supplier>(prefix: "customers" | "suppliers") {
  const { t } = useTranslation("master");
  const { options: statusOptions, descriptor } = useStatusOptions();
  const columns = useMemo<DataTableColumn<T>[]>(
    () => [
      { id: "code", header: t("common.columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      {
        id: "name",
        header: t("common.columns.name"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="text-xs text-muted-foreground">{row.original.email ?? row.original.contactName ?? ""}</span>
          </div>
        ),
      },
      { id: "city", header: t("partners.columns.city"), meta: { hideBelow: "sm" }, cell: ({ row }) => row.original.city ?? "—" },
      { id: "term", header: t("partners.columns.paymentTerm"), meta: { align: "end", hideBelow: "md" }, cell: ({ row }) => t("common.days", { count: row.original.paymentTermDays }) },
    ],
    [t],
  );
  const statusColumn: DataTableColumn<T> = { id: "status", header: t("common.columns.status"), cell: ({ row }) => <Status status={descriptor(row.original.status)} /> };
  const importFields = [
    { id: "code", label: t("common.columns.code"), required: true },
    { id: "name", label: t("common.columns.name"), required: true },
    { id: "email", label: t("partners.fields.email") },
    { id: "phone", label: t("partners.fields.phone") },
    { id: "city", label: t("partners.columns.city") },
    { id: "npwp", label: t("partners.fields.npwp") },
    { id: "paymentTermDays", label: t("partners.fields.paymentTermDays") },
  ];
  const exportRows = (rows: T[]) =>
    downloadCsv(prefix, ["code", "name", "npwp", "address", "city", "phone", "email", "contactName", "paymentTermDays", "status"], rows.map((p) => [p.code, p.name, p.npwp, p.address, p.city, p.phone, p.email, p.contactName, p.paymentTermDays, p.status]));
  const importBody = (r: Record<string, string>) => {
    if (!r.code || !r.name) throw new Error(t("errors.required"));
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) throw new Error(t("errors.emailInvalid"));
    return { ...emptyPartner, code: r.code, name: r.name, email: r.email, phone: r.phone, city: r.city, npwp: r.npwp, paymentTermDays: Number(r.paymentTermDays || 30) };
  };
  return { t, statusOptions, columns, statusColumn, importFields, exportRows, importBody };
}

function PartnerFields<V extends z.infer<typeof partnerSchema>>({ control, statusOptions }: { control: Control<V>; statusOptions: { value: string; label: string }[] }) {
  const { t } = useTranslation("master");
  const n = (name: keyof z.infer<typeof partnerSchema>) => name as Path<V>;
  return (
    <>
      <TextField control={control} name={n("code")} label={t("common.columns.code")} />
      <TextField control={control} name={n("name")} label={t("common.columns.name")} />
      <TextField control={control} name={n("npwp")} label={t("partners.fields.npwp")} placeholder="00.000.000.0-000.000" />
      <TextField control={control} name={n("contactName")} label={t("partners.fields.contactName")} />
      <TextField control={control} name={n("email")} label={t("partners.fields.email")} type="email" />
      <TextField control={control} name={n("phone")} label={t("partners.fields.phone")} />
      <TextareaField control={control} name={n("address")} label={t("partners.fields.address")} />
      <TextField control={control} name={n("city")} label={t("partners.columns.city")} />
      <NumberField control={control} name={n("paymentTermDays")} label={t("partners.fields.paymentTermDays")} min={0} suffix={t("common.daysSuffix")} />
      <SelectField control={control} name={n("status")} label={t("common.columns.status")} options={statusOptions} />
    </>
  );
}

export function CustomersPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const [importing, setImporting] = useState(false);
  const { t, statusOptions, columns, statusColumn, importFields, exportRows, importBody } = usePartnerParts<Customer>("customers");
  const query = customerQueries.useList({ q: search, filter: { status }, sort: [{ field: "name", direction: "asc" }] });
  const allColumns = useMemo<DataTableColumn<Customer>[]>(
    () => [...columns, { id: "creditLimit", header: t("customers.fields.creditLimit"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => <Money value={row.original.creditLimit} /> }, statusColumn],
    [columns, statusColumn, t],
  );
  return (
    <>
      <MasterListPage<Customer, CustomerValues, CustomerBody>
        prefix="customers"
        icon={UsersThree}
        canWrite={useHasPermission("master.customer.write")}
        query={query}
        save={customerQueries.useSave()}
        remove={customerQueries.useDelete()}
        columns={allColumns}
        schema={customerSchema}
        emptyValues={{ ...emptyPartner, creditLimit: "0" }}
        toValues={(c) => ({ ...partnerValues(c), creditLimit: c.creditLimit })}
        toBody={(v) => ({ ...partnerBody(v), creditLimit: v.creditLimit })}
        nameOf={(c) => c.name}
        search={search}
        onSearchChange={setSearch}
        filterBar={<StatusFilter value={status} onChange={setStatus} />}
        onExport={exportRows}
        onImport={() => setImporting(true)}
        renderFields={(control) => (
          <>
            <PartnerFields control={control} statusOptions={statusOptions} />
            <CurrencyField control={control} name="creditLimit" label={t("customers.fields.creditLimit")} currency="IDR" />
          </>
        )}
      />
      <CsvImportDialog<CustomerBody>
        open={importing}
        onClose={() => setImporting(false)}
        title={t("customers.importTitle")}
        fields={importFields}
        create={customerApi.create}
        onDone={() => void query.refetch()}
        toBody={(r) => ({ ...partnerBody(importBody(r)), creditLimit: "0" })}
      />
    </>
  );
}

export function SuppliersPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ActiveStatus>("");
  const [importing, setImporting] = useState(false);
  const { t, statusOptions, columns, statusColumn, importFields, exportRows, importBody } = usePartnerParts<Supplier>("suppliers");
  const query = supplierQueries.useList({ q: search, filter: { status }, sort: [{ field: "name", direction: "asc" }] });
  const allColumns = useMemo<DataTableColumn<Supplier>[]>(
    () => [...columns, { id: "leadTime", header: t("suppliers.fields.leadTimeDays"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => t("common.days", { count: row.original.leadTimeDays }) }, statusColumn],
    [columns, statusColumn, t],
  );
  return (
    <>
      <MasterListPage<Supplier, SupplierValues, SupplierBody>
        prefix="suppliers"
        icon={Truck}
        canWrite={useHasPermission("master.supplier.write")}
        query={query}
        save={supplierQueries.useSave()}
        remove={supplierQueries.useDelete()}
        columns={allColumns}
        schema={supplierSchema}
        emptyValues={{ ...emptyPartner, leadTimeDays: 7 }}
        toValues={(s) => ({ ...partnerValues(s), leadTimeDays: s.leadTimeDays })}
        toBody={(v) => ({ ...partnerBody(v), leadTimeDays: v.leadTimeDays })}
        nameOf={(s) => s.name}
        search={search}
        onSearchChange={setSearch}
        filterBar={<StatusFilter value={status} onChange={setStatus} />}
        onExport={exportRows}
        onImport={() => setImporting(true)}
        renderFields={(control) => (
          <>
            <PartnerFields control={control} statusOptions={statusOptions} />
            <NumberField control={control} name="leadTimeDays" label={t("suppliers.fields.leadTimeDays")} min={0} suffix={t("common.daysSuffix")} />
          </>
        )}
      />
      <CsvImportDialog<SupplierBody>
        open={importing}
        onClose={() => setImporting(false)}
        title={t("suppliers.importTitle")}
        fields={importFields}
        create={supplierApi.create}
        onDone={() => void query.refetch()}
        toBody={(r) => ({ ...partnerBody(importBody(r)), leadTimeDays: 7 })}
      />
    </>
  );
}
