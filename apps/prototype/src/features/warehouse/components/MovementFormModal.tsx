/**
 * Barang masuk / keluar manual. Barang dari supplier hanya bisa diterima di pusat (Jakarta)
 * dan hanya di situ harga diisi; selain itu nilai memakai harga Inventory.
 */
import { useTranslation } from "react-i18next";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { SelectField, TextField, TextareaField } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { toast } from "sonner";
import { ApiError } from "@ozwals/api-client";
import { customerQueries, supplierQueries } from "@/features/master/master.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useStockMap } from "@/features/inventory/inventory.api";
import { useCreateMovement, type MovementBody } from "../warehouse.api";
import { PartLinesEditor } from "./PartLinesEditor";
import { applyFieldErrors, generalError, useResetOnOpen } from "../lib";

const HQ = "br-jkt";
const zQty = z.string().regex(/^\d+(\.\d+)?$/, "warehouse:errors.numberInvalid");
const schema = z.object({
  branchId: z.string().min(1, "warehouse:errors.required"),
  store: z.enum(["stock", "wip", "fg", "reject"]),
  date: z.string().min(1, "warehouse:errors.required"),
  kind: z.enum(["customer", "supplier", "production", "other"]),
  partyId: z.string(),
  partyName: z.string(),
  note: z.string(),
  lines: z.array(z.object({ partId: z.string().min(1, "warehouse:errors.required"), qty: zQty, unitCost: z.string().optional() })).min(1),
});
type Values = z.infer<typeof schema>;

const today = () => new Date().toISOString().slice(0, 10);

export function MovementFormModal({ direction, onClose }: { direction: "in" | "out" | null; onClose: () => void }) {
  const { t } = useTranslation("warehouse");
  const refs = useWarehouseRefs();
  const save = useCreateMovement();
  const customers = customerQueries.useLookup().data?.rows ?? [];
  const suppliers = supplierQueries.useLookup().data?.rows ?? [];
  const form = useForm<Values>({ resolver: zodResolver(schema) as Resolver<Values> });
  const open = direction !== null;
  useResetOnOpen<Values>(open, form, () => ({
    branchId: refs.myBranchId ?? HQ,
    store: "stock",
    date: today(),
    kind: direction === "in" ? ((refs.myBranchId ?? HQ) === HQ ? "supplier" : "other") : "customer",
    partyId: "",
    partyName: "",
    note: "",
    lines: [{ partId: "", qty: "1", unitCost: "0" }],
  }), () => save.reset());

  const [branchId, store, kind] = useWatch({ control: form.control, name: ["branchId", "store", "kind"] });
  const branch = refs.branches.find((b) => b.id === branchId);
  const priced = direction === "in" && kind === "supplier";
  // Pembelian hanya lewat pusat: di cabang lain "Supplier" tidak ditawarkan untuk barang masuk.
  const kinds = direction === "in" ? (branchId === HQ ? (["supplier", "customer", "production", "other"] as const) : (["customer", "production", "other"] as const)) : (["customer", "supplier", "production", "other"] as const);
  const stores = (["stock", "wip", "fg", "reject"] as const).filter((s) => branch?.isProduction || s === "stock" || s === "reject");
  const partyOptions = kind === "customer" ? customers.map((c) => ({ value: c.id, label: c.name })) : kind === "supplier" ? suppliers.map((c) => ({ value: c.id, label: c.name })) : [];

  const stock = useStockMap(direction === "out" ? branchId : undefined, store).data;
  const availableOf = direction === "out" && stock ? (partId: string) => stock.get(partId) ?? "0" : undefined;

  const submit = form.handleSubmit((v) => {
    const partyName = v.kind === "customer" || v.kind === "supplier" ? (partyOptions.find((o) => o.value === v.partyId)?.label ?? "") : v.partyName || t(`kinds.${v.kind}`);
    const body: MovementBody = {
      direction: direction!,
      branchId: v.branchId,
      store: v.store,
      date: v.date,
      counterparty: { kind: v.kind, id: v.partyId || undefined, name: partyName },
      note: v.note || undefined,
      lines: v.lines.map((l) => ({ partId: l.partId, qty: l.qty, unitCost: priced ? l.unitCost : undefined })),
    };
    save.mutate(body, {
      onSuccess: (rows) => {
        toast.success(t("movement.saved", { number: rows[0]?.number ?? "" }));
        onClose();
      },
      onError: (error) => {
        applyFieldErrors(form, error);
        const party = error instanceof ApiError ? error.fieldErrors?.["counterparty.name"] : undefined;
        if (party) form.setError("partyName", { message: party[0] });
      },
    });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={direction === "in" ? t("movement.titleIn") : t("movement.titleOut")}
      submitLabel={t("save")}
      onSubmit={submit}
      isSubmitting={save.isPending}
      size="xl"
    >
      {generalError(save.error) ? <MessageStrip className="mb-4" tone="danger">{generalError(save.error)}</MessageStrip> : null}
      {direction === "in" && branchId !== HQ ? <MessageStrip className="mb-4" tone="info">{t("movement.hqOnly")}</MessageStrip> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField control={form.control} name="branchId" label={t("fields.branch")} options={refs.branches.map((b) => ({ value: b.id, label: b.name }))} disabled={!!refs.myBranchId} />
        <SelectField control={form.control} name="store" label={t("fields.store")} options={stores.map((s) => ({ value: s, label: t(`inventory:stores.${s}`) }))} />
        <TextField control={form.control} name="date" label={t("fields.date")} type="date" />
        <SelectField control={form.control} name="kind" label={direction === "in" ? t("fields.source") : t("fields.destination")} options={kinds.map((k) => ({ value: k, label: t(`kinds.${k}`) }))} />
        {kind === "customer" || kind === "supplier" ? (
          <SelectField control={form.control} name="partyId" label={t(`kinds.${kind}`)} options={partyOptions} placeholder={t("pick")} />
        ) : (
          <TextField control={form.control} name="partyName" label={t("fields.partyName")} placeholder={kind === "production" ? t("kinds.production") : ""} />
        )}
        <TextareaField control={form.control} name="note" label={t("fields.note")} />
        <PartLinesEditor control={form.control} showPrice={priced} availableOf={availableOf} />
      </div>
    </FormModal>
  );
}
