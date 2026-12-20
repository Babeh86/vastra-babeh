/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Satu halaman, satu tab per bagian pengaturan; tiap bagian form kecil dengan tombol
 * Simpan sendiri. Hanya `settings.config.manage` yang boleh menyimpan.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFieldArray, useForm, type Control, type DefaultValues, type FieldValues, type Path, type Resolver, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z, type ZodType } from "zod";
import { Plus, Trash } from "@phosphor-icons/react";
import { Button, Code, CurrencyField, DecimalField, FormSection, Input, NumberField, SelectField, TextField, TextareaField } from "@ozwals/ui";
import { PageLayout } from "@ozwals/ui";
import { LoadingState, MessageStrip, ForbiddenState } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { ApiError } from "@ozwals/api-client";
import { formatDocNumber } from "@ozwals/utils";
import { toast } from "sonner";
import { DOC_TYPES, DOC_PREFIX, useSaveSettings, useSettings, type DocType, type SettingsMap, type SettingsSection, type WorkCalendar } from "../settings.api";
import { branchQueries, machineQueries, roleQueries, userQueries } from "@/features/master/master.api";
import { SettingsAuditPanel } from "../components/SettingsAuditPanel";
import { readLogoFile } from "../components/logo-image";
import { CalendarMonth } from "../components/CalendarMonth";
import { DAY_NAMES, capacityHoursFor, effectiveHoursPerDay, workDaysInMonth } from "../calendar";

const SECTIONS: SettingsSection[] = ["company", "numbering", "sales", "ppic", "engineering", "purchase", "production", "calendar", "accounting"];
const zDec = z.string().regex(/^\d+(\.\d+)?$/, "settings:errors.numberInvalid");
const zReq = z.string().min(1, "settings:errors.required");
const BASIS = ["per_machine_hour", "per_labor_hour", "pct_direct"] as const;

export function SettingsPage() {
  const { t } = useTranslation("settings");
  const canManage = useHasPermission("settings.config.manage");
  const canOverhead = useHasPermission("settings.overhead.manage");
  const canCalendar = useHasPermission("ppic.calendar.manage");
  // Superadmin melihat semua bagian; PPIC hanya yang diizinkan (overhead & kalender kerja).
  const visible = useMemo(() => {
    if (canManage) return SECTIONS;
    const own: SettingsSection[] = [];
    if (canOverhead) own.push("production");
    if (canCalendar) own.push("calendar");
    return SECTIONS.filter((s) => own.includes(s));
  }, [canManage, canOverhead, canCalendar]);
  const [tab, setTab] = useState<SettingsSection>(visible[0] ?? "production");
  if (visible.length === 0) return <ForbiddenState title={t("forbidden.title")} description={t("forbidden.description")} backLabel={t("forbidden.back")} />;
  return (
    <PageLayout title={t("title")} tabs={visible.map((s) => ({ id: s, label: t(`sections.${s}`) }))} activeTab={tab} onTabChange={(id) => setTab(id as SettingsSection)}>
      {tab === "company" ? <CompanyForm /> : null}
      {tab === "numbering" ? <NumberingForm /> : null}
      {tab === "sales" ? <SalesForm /> : null}
      {tab === "ppic" ? <PpicForm /> : null}
      {tab === "engineering" ? <EngineeringForm /> : null}
      {tab === "purchase" ? <PurchaseForm /> : null}
      {tab === "production" ? <ProductionForm /> : null}
      {tab === "calendar" ? <CalendarForm /> : null}
      {tab === "accounting" ? <AccountingForm /> : null}
      {canManage ? <SettingsAuditPanel section={tab} /> : null}
    </PageLayout>
  );
}

type SettingsFormProps<K extends SettingsSection, V extends FieldValues> = {
  section: K;
  schema: ZodType<V, V>;
  toValues: (data: SettingsMap[K]) => V;
  toBody: (values: V, current: SettingsMap[K]) => SettingsMap[K];
  children: (control: Control<V>, form: UseFormReturn<V>, current: SettingsMap[K]) => ReactNode;
};

/** Muat bagian dulu; form baru dipasang setelah data ada supaya defaultValues lengkap. */
function SettingsForm<K extends SettingsSection, V extends FieldValues>(props: SettingsFormProps<K, V>) {
  const query = useSettings(props.section);
  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <MessageStrip tone="danger">{query.error?.message}</MessageStrip>;
  return <SettingsFormInner {...props} current={query.data} />;
}

/** Form → simpan; 422 ke field, lainnya sebagai pesan. */
function SettingsFormInner<K extends SettingsSection, V extends FieldValues>({
  section,
  schema,
  toValues,
  toBody,
  children,
  current,
}: SettingsFormProps<K, V> & { current: SettingsMap[K] }) {
  const { t } = useTranslation("settings");
  const canManage = useHasPermission("settings.config.manage");
  const canOverhead = useHasPermission("settings.overhead.manage");
  const canCalendar = useHasPermission("ppic.calendar.manage");
  // PPIC boleh menyimpan bagian yang menjadi tanggung jawabnya; sisanya Superadmin.
  const canWrite = canManage || (section === "production" && canOverhead) || (section === "calendar" && canCalendar);
  const save = useSaveSettings(section);
  const form = useForm<V>({ resolver: zodResolver(schema) as Resolver<V>, defaultValues: toValues(current) as DefaultValues<V> });

  const submit = form.handleSubmit((values) =>
    save.mutate(toBody(values, current), {
      onSuccess: (data) => {
        toast.success(t("saved"));
        form.reset(toValues(data));
      },
      onError: (error) => {
        if (error instanceof ApiError && error.fieldErrors) {
          for (const [field, messages] of Object.entries(error.fieldErrors)) form.setError(field as Path<V>, { message: messages[0] });
        }
      },
    }),
  );

  return (
    <form onSubmit={submit} className="space-y-6">
      {!canWrite ? <MessageStrip tone="info">{t("readOnly")}</MessageStrip> : null}
      {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? <MessageStrip tone="danger">{save.error.message}</MessageStrip> : null}
      <fieldset disabled={!canWrite} className="space-y-6">
        {children(form.control, form, current)}
      </fieldset>
      {canWrite ? (
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
            {t("save")}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

/** Header + baris untuk tabel editor di dalam form pengaturan. */
function EditorTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            {headers.map((h, i) => (
              <th key={`${h}-${i}`} className="pb-2 pr-4 font-medium">
                {h}
              </th>
            ))}
            <th className="pb-2" />
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function RemoveRowButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button type="button" size="sm" variant="ghost" onClick={onClick} aria-label={label}>
      <Trash />
    </Button>
  );
}

// ── Profil perusahaan ───────────────────────────────────────────────────────
const companySchema = z.object({
  name: zReq, address: z.string(), phone: z.string(), email: z.string().email("settings:errors.emailInvalid").or(z.literal("")), npwp: z.string(),
  bankName: z.string(), bankAccount: z.string(), bankHolder: z.string(), logoUrl: z.string(),
  banks: z.array(z.object({ branchId: z.string(), bankName: z.string(), account: z.string(), holder: z.string() })),
});
type CompanyValues = z.infer<typeof companySchema>;
function CompanyForm() {
  const { t } = useTranslation("settings");
  const branchQuery = branchQueries.useLookup();
  const branches = useMemo(() => branchQuery.data?.rows ?? [], [branchQuery.data]);
  const branchName = useMemo(() => new Map(branches.map((b) => [b.id, b.name])), [branches]);
  return (
    <SettingsForm
      section="company"
      schema={companySchema}
      toValues={(d) => ({ ...d, banks: d.banks ?? [] })}
      toBody={(v) => v}
    >
      {(control, form) => (
        <>
          <FormSection title={t("company.identity")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField control={control} name="name" label={t("company.name")} />
              <TextField control={control} name="npwp" label={t("company.npwp")} />
              <div className="sm:col-span-2">
                <TextareaField control={control} name="address" label={t("company.address")} />
              </div>
              <TextField control={control} name="phone" label={t("company.phone")} />
              <TextField control={control} name="email" label={t("company.email")} type="email" />
            </div>
          </FormSection>
          <FormSection title={t("company.logo")} description={t("company.logoHint")}>
            <div className="flex items-center gap-4">
              {form.watch("logoUrl") ? (
                <div className="flex h-16 max-w-40 items-center rounded border border-border bg-surface p-1">
                  <img src={form.watch("logoUrl")} alt="" className="h-full w-auto max-w-full object-contain object-left" />
                </div>
              ) : (
                <div className="flex h-16 w-40 items-center justify-center rounded border border-dashed border-border text-xs text-muted-foreground">{t("company.noLogo")}</div>
              )}
              <label className="cursor-pointer text-sm text-primary underline-offset-2 hover:underline">
                {t("company.pickLogo")}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    form.setValue("logoUrl", await readLogoFile(file), { shouldDirty: true });
                    e.target.value = "";
                  }}
                />
              </label>
              {form.watch("logoUrl") ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => form.setValue("logoUrl", "", { shouldDirty: true })}>
                  {t("company.removeLogo")}
                </Button>
              ) : null}
            </div>
          </FormSection>
          <FormSection title={t("company.bank")} description={t("company.bankHint")}>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField control={control} name="bankName" label={t("company.bankName")} />
              <TextField control={control} name="bankAccount" label={t("company.bankAccount")} />
              <TextField control={control} name="bankHolder" label={t("company.bankHolder")} />
            </div>
          </FormSection>
          <FormSection title={t("company.banksPerBranch")} description={t("company.banksPerBranchHint")}>
            <BanksEditor control={control} branchName={branchName} branches={branches} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}

function BanksEditor({ control, branches, branchName }: { control: Control<CompanyValues>; branches: { id: string; name: string }[]; branchName: Map<string, string> }) {
  const { t } = useTranslation("settings");
  const { fields, append, remove } = useFieldArray({ control, name: "banks" });
  const branchOptions = branches.map((b) => ({ value: b.id, label: b.name }));
  return (
    <div className="space-y-3">
      <EditorTable headers={[t("company.branch"), t("company.bankName"), t("company.bankAccount"), t("company.bankHolder")]}>
        {fields.map((field, i) => (
          <tr key={field.id} className="border-t border-border align-top">
            <td className="py-2 pr-4">
              <SelectField control={control} name={`banks.${i}.branchId`} label="" options={branchOptions} />
              <span className="sr-only">{branchName.get(field.branchId)}</span>
            </td>
            <td className="py-2 pr-4">
              <TextField control={control} name={`banks.${i}.bankName`} label="" />
            </td>
            <td className="py-2 pr-4">
              <TextField control={control} name={`banks.${i}.account`} label="" />
            </td>
            <td className="py-2 pr-4">
              <TextField control={control} name={`banks.${i}.holder`} label="" />
            </td>
            <td className="py-2 text-right">
              <RemoveRowButton onClick={() => remove(i)} label={t("common.remove")} />
            </td>
          </tr>
        ))}
      </EditorTable>
      <Button type="button" size="sm" variant="outline" onClick={() => append({ branchId: branches[0]?.id ?? "", bankName: "", account: "", holder: "" })}>
        <Plus /> {t("company.addBank")}
      </Button>
    </div>
  );
}

// ── Penomoran ───────────────────────────────────────────────────────────────
const numberingSchema = z.object({
  rules: z.array(z.object({ docType: z.string(), pattern: z.string().regex(/\{SEQ(:\d+)?\}/, "settings:errors.patternSeq"), resetPeriod: z.enum(["none", "month", "year"]), nextSeq: z.number(), periodKey: z.string(), counters: z.record(z.string(), z.number()).optional() })),
});
function NumberingForm() {
  const { t } = useTranslation("settings");
  const periodOptions = (["none", "month", "year"] as const).map((p) => ({ value: p, label: t(`numbering.period.${p}`) }));
  return (
    <SettingsForm
      section="numbering"
      schema={numberingSchema}
      toValues={(rules) => ({ rules: DOC_TYPES.map((d) => rules.find((r) => r.docType === d) ?? { docType: d, pattern: "{SEQ:4}", resetPeriod: "none" as const, nextSeq: 1, periodKey: "" }) })}
      toBody={(v) => v.rules.map((r) => ({ ...r, docType: r.docType as (typeof DOC_TYPES)[number] }))}
    >
      {(control, form) => (
        <FormSection title={t("numbering.title")} description={t("numbering.hint")}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 pr-4 font-medium">{t("numbering.docType")}</th>
                  <th className="pb-2 pr-4 font-medium">{t("numbering.pattern")}</th>
                  <th className="pb-2 pr-4 font-medium">{t("numbering.reset")}</th>
                  <th className="pb-2 pr-4 text-right font-medium">{t("numbering.nextSeq")}</th>
                  <th className="pb-2 font-medium">{t("numbering.preview")}</th>
                </tr>
              </thead>
              <tbody>
                {form.watch("rules").map((rule, i) => (
                  <tr key={rule.docType} className="border-t border-border align-top">
                    <td className="py-2 pr-4 font-medium">{t(`numbering.types.${rule.docType}`)}</td>
                    <td className="py-2 pr-4">
                      <TextField control={control} name={`rules.${i}.pattern`} label="" />
                    </td>
                    <td className="py-2 pr-4">
                      <SelectField control={control} name={`rules.${i}.resetPeriod`} label="" options={periodOptions} />
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{rule.nextSeq}</td>
                    <td className="py-2">
                      <Code value={formatDocNumber(rule.pattern, { seq: rule.nextSeq, branch: "JKT", prefix: DOC_PREFIX[rule.docType as DocType] })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t("numbering.tokens")}</p>
        </FormSection>
      )}
    </SettingsForm>
  );
}

// ── Penjualan ───────────────────────────────────────────────────────────────
const salesSchema = z.object({ maxDiscountSalesPct: zDec, maxDiscountManagerPct: zDec, monthlyTargetTotal: zDec, targets: z.record(z.string(), zDec) });
function SalesForm() {
  const { t } = useTranslation("settings");
  const roles = roleQueries.useLookup().data?.rows;
  const users = userQueries.useLookup().data?.rows;
  const salesUsers = useMemo(() => {
    const salesRoleIds = new Set((roles ?? []).filter((r) => r.code === "sales" || r.code === "salesmgr").map((r) => r.id));
    return (users ?? []).filter((u) => salesRoleIds.has(u.roleId) && u.status === "aktif");
  }, [roles, users]);
  return (
    <SettingsForm
      section="sales"
      schema={salesSchema}
      toValues={(d) => ({ ...d, targets: Object.fromEntries(salesUsers.map((u) => [u.id, d.targets.find((x) => x.userId === u.id)?.amount ?? "0"])) })}
      toBody={(v) => ({ ...v, targets: Object.entries(v.targets).map(([userId, amount]) => ({ userId, amount })) })}
    >
      {(control) => (
        <>
          <FormSection title={t("sales.discount")} description={t("sales.discountHint")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <DecimalField control={control} name="maxDiscountSalesPct" label={t("sales.maxDiscountSales")} suffix="%" />
              <DecimalField control={control} name="maxDiscountManagerPct" label={t("sales.maxDiscountManager")} suffix="%" />
            </div>
          </FormSection>
          <FormSection title={t("sales.target")} description={t("sales.targetHint")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <CurrencyField control={control} name="monthlyTargetTotal" label={t("sales.monthlyTargetTotal")} currency="IDR" />
              {salesUsers.map((u) => (
                <CurrencyField key={u.id} control={control} name={`targets.${u.id}` as `targets.${string}`} label={u.name} currency="IDR" />
              ))}
            </div>
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}

// ── PPIC ────────────────────────────────────────────────────────────────────
const ppicSchema = z.object({
  hoursPerShift: z.number().min(1).max(24), shiftsPerDay: z.number().min(1).max(3), workDaysPerMonth: z.number().min(1).max(31),
  defaultScrapPct: zDec, grossMethod: z.enum(["multiply", "yield"]), defaultSafetyStock: zDec, allowancePct: zDec,
});
function PpicForm() {
  const { t } = useTranslation("settings");
  return (
    <SettingsForm section="ppic" schema={ppicSchema} toValues={(d) => d} toBody={(v) => v}>
      {(control) => (
        <>
          <FormSection title={t("ppic.capacity")}>
            <div className="grid gap-4 sm:grid-cols-3">
              <NumberField control={control} name="hoursPerShift" label={t("ppic.hoursPerShift")} min={1} max={24} />
              <NumberField control={control} name="shiftsPerDay" label={t("ppic.shiftsPerDay")} min={1} max={3} />
              <NumberField control={control} name="workDaysPerMonth" label={t("ppic.workDaysPerMonth")} min={1} max={31} />
            </div>
          </FormSection>
          <FormSection title={t("ppic.material")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <DecimalField control={control} name="defaultScrapPct" label={t("ppic.defaultScrapPct")} suffix="%" />
              <SelectField control={control} name="grossMethod" label={t("ppic.grossMethod")} options={[{ value: "multiply", label: t("ppic.grossMultiply") }, { value: "yield", label: t("ppic.grossYield") }]} />
              <DecimalField control={control} name="defaultSafetyStock" label={t("ppic.defaultSafetyStock")} />
              <DecimalField control={control} name="allowancePct" label={t("ppic.allowancePct")} suffix="%" />
            </div>
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}

// ── Engineering ─────────────────────────────────────────────────────────────
const engineeringSchema = z.object({ overheadPct: zDec, adminPct: zDec, depreciationPct: zDec, safetyPct: zDec, maintenancePct: zDec });
function EngineeringForm() {
  const { t } = useTranslation("settings");
  const fields = ["overheadPct", "adminPct", "depreciationPct", "safetyPct", "maintenancePct"] as const;
  return (
    <SettingsForm section="engineering" schema={engineeringSchema} toValues={(d) => d} toBody={(v) => v}>
      {(control) => (
        <FormSection title={t("engineering.indirect")} description={t("engineering.indirectHint")}>
          <div className="grid gap-4 sm:grid-cols-3">
            {fields.map((f) => (
              <DecimalField key={f} control={control} name={f} label={t(`engineering.${f}`)} suffix="%" />
            ))}
          </div>
        </FormSection>
      )}
    </SettingsForm>
  );
}

// ── Purchase ────────────────────────────────────────────────────────────────
const purchaseSchema = z.object({ priceVarianceWarnPct: zDec, vendorLinkDays: z.number().min(1).max(90) });
function PurchaseForm() {
  const { t } = useTranslation("settings");
  return (
    <SettingsForm section="purchase" schema={purchaseSchema} toValues={(d) => d} toBody={(v) => v}>
      {(control) => (
        <FormSection title={t("purchase.title")} description={t("purchase.hint")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <DecimalField control={control} name="priceVarianceWarnPct" label={t("purchase.priceVarianceWarnPct")} suffix="%" />
            <NumberField control={control} name="vendorLinkDays" label={t("purchase.vendorLinkDays")} min={1} max={90} suffix={t("purchase.daysSuffix")} />
          </div>
        </FormSection>
      )}
    </SettingsForm>
  );
}

// ── Production (overhead pabrik, diisi PPIC) ────────────────────────────────
const productionSchema = z.object({
  basis: z.enum(BASIS),
  overheadComponents: z.array(z.object({ code: z.string(), name: z.string(), monthly: zDec, basis: z.enum(BASIS) })),
});
type ProductionValues = z.infer<typeof productionSchema>;
function ProductionForm() {
  const { t } = useTranslation("settings");
  return (
    <SettingsForm
      section="production"
      schema={productionSchema}
      toValues={(d) => ({ basis: d.basis, overheadComponents: d.overheadComponents })}
      toBody={(v) => v}
    >
      {(control) => (
        <FormSection title={t("production.overhead")} description={t("production.overheadHint")}>
          <div className="mb-4 max-w-sm">
            <SelectField
              control={control}
              name="basis"
              label={t("production.basis")}
              options={BASIS.map((b) => ({ value: b, label: t(`production.bases.${b}`) }))}
            />
          </div>
          <OverheadEditor control={control} />
        </FormSection>
      )}
    </SettingsForm>
  );
}

function OverheadEditor({ control }: { control: Control<ProductionValues> }) {
  const { t } = useTranslation("settings");
  const { fields, append, remove } = useFieldArray({ control, name: "overheadComponents" });
  const basisOptions = BASIS.map((b) => ({ value: b, label: t(`production.bases.${b}`) }));
  return (
    <div className="space-y-3">
      <EditorTable headers={[t("production.component"), t("production.monthly"), t("production.basis")]}>
        {fields.map((field, i) => (
          <tr key={field.id} className="border-t border-border align-top">
            <td className="py-2 pr-4">
              <TextField control={control} name={`overheadComponents.${i}.name`} label="" />
            </td>
            <td className="py-2 pr-4">
              <CurrencyField control={control} name={`overheadComponents.${i}.monthly`} label="" currency="IDR" />
            </td>
            <td className="py-2 pr-4">
              <SelectField control={control} name={`overheadComponents.${i}.basis`} label="" options={basisOptions} />
            </td>
            <td className="py-2 text-right">
              <RemoveRowButton onClick={() => remove(i)} label={t("common.remove")} />
            </td>
          </tr>
        ))}
      </EditorTable>
      <Button type="button" size="sm" variant="outline" onClick={() => append({ code: `comp-${Date.now()}`, name: "", monthly: "0", basis: "per_machine_hour" })}>
        <Plus /> {t("production.addComponent")}
      </Button>
    </div>
  );
}

// ── Kalender kerja ──────────────────────────────────────────────────────────
const zDateEntry = z.object({ date: z.string().min(1, "settings:errors.required"), name: z.string().min(1, "settings:errors.required") });
const calendarSchema = z.object({
  shiftsPerDay: z.number().min(1).max(3),
  shiftHours: z.number().min(1).max(24),
  breakMinutesPerShift: z.number().min(0).max(240),
  workDays: z.array(z.number()).min(1, "settings:errors.required"),
  holidays: z.array(zDateEntry),
  extraWorkDays: z.array(zDateEntry),
  machineMaintenance: z.record(z.string(), z.number().min(0).max(744)),
});
type CalendarValues = z.infer<typeof calendarSchema>;
function CalendarForm() {
  const { t } = useTranslation("settings");
  const machines = machineQueries.useLookup().data?.rows ?? [];
  const month = new Date().toISOString().slice(0, 7);
  return (
    <SettingsForm
      section="calendar"
      schema={calendarSchema}
      toValues={(d) => ({ ...d, workDays: d.workDays ?? [], holidays: d.holidays ?? [], extraWorkDays: d.extraWorkDays ?? [], machineMaintenance: d.machineMaintenance ?? {} })}
      toBody={(v) => v}
    >
      {(control, form) => {
        const values = form.watch() as CalendarValues;
        const cal = values as unknown as WorkCalendar;
        const effective = effectiveHoursPerDay(cal);
        const days = workDaysInMonth(cal, month);
        return (
          <>
            <FormSection title={t("calendar.shift")} description={t("calendar.shiftHint")}>
              <div className="grid gap-4 sm:grid-cols-3">
                <NumberField control={control} name="shiftsPerDay" label={t("calendar.shiftsPerDay")} min={1} max={3} />
                <NumberField control={control} name="shiftHours" label={t("calendar.shiftHours")} min={1} max={24} />
                <NumberField control={control} name="breakMinutesPerShift" label={t("calendar.breakMinutes")} min={0} max={240} suffix={t("calendar.minutes")} />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <Stat label={t("calendar.effectiveHours")} value={`${effective.toFixed(1)} ${t("calendar.hours")}`} />
                <Stat label={t("calendar.workDaysThisMonth")} value={String(days)} />
                <Stat label={t("calendar.holidayCount")} value={String((values.holidays ?? []).length)} />
                <Stat label={t("calendar.extraCount")} value={String((values.extraWorkDays ?? []).length)} />
              </div>
            </FormSection>

            <FormSection title={t("calendar.workDaysTitle")} description={t("calendar.workDaysHint")}>
              <div className="flex flex-wrap gap-2">
                {DAY_NAMES.map((name, index) => {
                  const active = (values.workDays ?? []).includes(index);
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = new Set(values.workDays ?? []);
                        if (active) next.delete(index);
                        else next.add(index);
                        form.setValue("workDays", [...next].sort(), { shouldDirty: true });
                      }}
                      className={`h-9 rounded-[var(--radius-button)] border px-3 text-sm transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:bg-interactive-hover"}`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </FormSection>

            <FormSection title={t("calendar.calendarTitle")} description={t("calendar.calendarHint")}>
              <CalendarMonth
                calendar={cal}
                onChange={(next) => {
                  form.setValue("holidays", next.holidays, { shouldDirty: true });
                  form.setValue("extraWorkDays", next.extraWorkDays, { shouldDirty: true });
                }}
              />
            </FormSection>

            <FormSection title={t("calendar.maintenanceTitle")} description={t("calendar.maintenanceHint")}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="pb-2 pr-4 font-medium">{t("calendar.machine")}</th>
                      <th className="pb-2 pr-4 font-medium">{t("calendar.oee")}</th>
                      <th className="pb-2 pr-4 font-medium">{t("calendar.maintenanceHours")}</th>
                      <th className="pb-2 text-right font-medium">{t("calendar.capacity")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {machines.map((m) => {
                      const hours = Number(values.machineMaintenance?.[m.id] ?? 0);
                      const capacity = capacityHoursFor({ id: m.id, oeePct: m.oeePct }, cal, month);
                      return (
                        <tr key={m.id} className="border-t border-border">
                          <td className="py-2 pr-4 font-medium">{m.name}</td>
                          <td className="py-2 pr-4 text-muted-foreground">{m.oeePct}%</td>
                          <td className="py-2 pr-4">
                            <Input
                              aria-label={`${m.name} ${t("calendar.maintenanceHours")}`}
                              inputMode="numeric"
                              value={String(hours)}
                              onChange={(e) => form.setValue(`machineMaintenance.${m.id}`, Number(e.target.value.replace(/\D/g, "")) || 0, { shouldDirty: true })}
                              className="w-24 text-right tabular-nums"
                            />
                          </td>
                          <td className="py-2 text-right tabular-nums">{capacity.toFixed(1)} {t("calendar.hours")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </FormSection>
          </>
        );
      }}
    </SettingsForm>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface-muted/60 px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}

// ── Accounting ──────────────────────────────────────────────────────────────
const accountingSchema = z.object({
  reminderDays: z.string().regex(/^-?\d+(\s*,\s*-?\d+)*$/, "settings:errors.reminderDays"),
  defaultTermDays: z.number().min(0),
  dpPct: zDec,
  reimbursementCategories: z.array(z.object({ code: z.string(), name: z.string(), limit: zDec })),
});
type AccountingValues = z.infer<typeof accountingSchema>;
function AccountingForm() {
  const { t } = useTranslation("settings");
  return (
    <SettingsForm
      section="accounting"
      schema={accountingSchema}
      toValues={(d) => ({ reminderDays: d.reminderDays.join(", "), defaultTermDays: d.defaultTermDays, dpPct: d.dpPct ?? "30", reimbursementCategories: d.reimbursementCategories ?? [] })}
      toBody={(v) => ({ reminderDays: v.reminderDays.split(",").map((x) => Number(x.trim())), defaultTermDays: v.defaultTermDays, dpPct: v.dpPct, reimbursementCategories: v.reimbursementCategories })}
    >
      {(control) => (
        <>
          <FormSection title={t("accounting.reminder")} description={t("accounting.reminderHint")}>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField control={control} name="reminderDays" label={t("accounting.reminderDays")} placeholder="-7, -3, 0, 3, 7" />
              <NumberField control={control} name="defaultTermDays" label={t("accounting.defaultTermDays")} min={0} />
              <DecimalField control={control} name="dpPct" label={t("accounting.dpPct")} suffix="%" />
            </div>
          </FormSection>
          <FormSection title={t("accounting.reimbursement")} description={t("accounting.reimbursementHint")}>
            <ReimbursementEditor control={control} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}

function ReimbursementEditor({ control }: { control: Control<AccountingValues> }) {
  const { t } = useTranslation("settings");
  const { fields, append, remove } = useFieldArray({ control, name: "reimbursementCategories" });
  return (
    <div className="space-y-3">
      <EditorTable headers={[t("accounting.categoryName"), t("accounting.categoryLimit")]}>
        {fields.map((field, i) => (
          <tr key={field.id} className="border-t border-border align-top">
            <td className="py-2 pr-4">
              <TextField control={control} name={`reimbursementCategories.${i}.name`} label="" />
            </td>
            <td className="py-2 pr-4">
              <CurrencyField control={control} name={`reimbursementCategories.${i}.limit`} label="" currency="IDR" />
              <p className="mt-1 text-xs text-muted-foreground">{t("accounting.limitZeroHint")}</p>
            </td>
            <td className="py-2 text-right">
              <RemoveRowButton onClick={() => remove(i)} label={t("common.remove")} />
            </td>
          </tr>
        ))}
      </EditorTable>
      <Button type="button" size="sm" variant="outline" onClick={() => append({ code: `cat-${Date.now()}`, name: "", limit: "0" })}>
        <Plus /> {t("accounting.addCategory")}
      </Button>
    </div>
  );
}
