/** Permintaan transfer — dibuat oleh cabang tujuan (peminta). */
import { useTranslation } from "react-i18next";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { SelectField, TextareaField } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { toast } from "sonner";
import { useStockMap } from "@/features/inventory/inventory.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useCreateTransfer } from "../warehouse.api";
import { PartLinesEditor } from "./PartLinesEditor";
import { applyFieldErrors, generalError, useResetOnOpen } from "../lib";

const schema = z
  .object({
    fromBranchId: z.string().min(1, "warehouse:errors.required"),
    toBranchId: z.string().min(1, "warehouse:errors.required"),
    note: z.string(),
    lines: z.array(z.object({ partId: z.string().min(1, "warehouse:errors.required"), qty: z.string().regex(/^\d+(\.\d+)?$/, "warehouse:errors.numberInvalid") })).min(1),
  })
  .refine((v) => v.fromBranchId !== v.toBranchId, { path: ["toBranchId"], message: "warehouse:errors.sameBranch" });
type Values = z.infer<typeof schema>;

export type TransferPrefill = { fromBranchId?: string; partId?: string };

export function TransferFormModal({ open, prefill, onClose }: { open: boolean; prefill?: TransferPrefill; onClose: () => void }) {
  const { t } = useTranslation("warehouse");
  const refs = useWarehouseRefs();
  const save = useCreateTransfer();
  const form = useForm<Values>({ resolver: zodResolver(schema) as Resolver<Values> });
  useResetOnOpen<Values>(open, form, () => {
    const to = refs.myBranchId ?? refs.branches.find((b) => !b.isProduction)?.id ?? "";
    const from = prefill?.fromBranchId ?? refs.branches.find((b) => b.id !== to)?.id ?? "";
    return { fromBranchId: from, toBranchId: to, note: "", lines: [{ partId: prefill?.partId ?? "", qty: "1" }] };
  }, () => save.reset());
  const fromBranchId = useWatch({ control: form.control, name: "fromBranchId" });
  const stock = useStockMap(fromBranchId || undefined, "stock").data;

  const submit = form.handleSubmit((v) =>
    save.mutate(
      { ...v, note: v.note || undefined },
      {
        onSuccess: (row) => {
          toast.success(t("transfer.created", { number: row.number }));
          onClose();
        },
        onError: (error) => applyFieldErrors(form, error),
      },
    ),
  );

  const options = refs.branches.map((b) => ({ value: b.id, label: b.name }));
  return (
    <FormModal open={open} onOpenChange={(o) => !o && onClose()} title={t("transfer.new")} description={t("transfer.newHint")} submitLabel={t("transfer.submit")} onSubmit={submit} isSubmitting={save.isPending} size="xl">
      {generalError(save.error) ? <MessageStrip className="mb-4" tone="danger">{generalError(save.error)}</MessageStrip> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField control={form.control} name="fromBranchId" label={t("transfer.from")} options={options} />
        <SelectField control={form.control} name="toBranchId" label={t("transfer.to")} options={options} disabled={!!refs.myBranchId} />
        <div className="sm:col-span-2">
          <TextareaField control={form.control} name="note" label={t("fields.note")} />
        </div>
        <PartLinesEditor control={form.control} availableOf={stock ? (partId) => stock.get(partId) ?? "0" : undefined} />
      </div>
    </FormModal>
  );
}
