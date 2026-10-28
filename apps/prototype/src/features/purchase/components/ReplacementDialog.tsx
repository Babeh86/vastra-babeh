/**
 * Minta ganti (012): Purchasing meminta vendor mengirim kekurangan / mengganti barang reject.
 * GR ditandai "Minta Ganti"; stok tidak berubah dan PO tetap terbuka.
 */
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { DateField, TextareaField } from "@ozwals/ui";
import { FormModal } from "@ozwals/platform-ui";
import { useGoodsReceiptDecision, type GoodsReceipt } from "../purchase.api";
import { applyFieldErrors, generalError } from "@/features/warehouse/lib";

const schema = z.object({
  shortage: z.boolean(),
  reject: z.boolean(),
  dueDate: z.string().min(1, "purchase:errors.required"),
  reason: z.string().min(1, "purchase:errors.required"),
});
type Values = z.infer<typeof schema>;

export function ReplacementDialog({ gr, onClose }: { gr: GoodsReceipt | null; onClose: () => void }) {
  const { t } = useTranslation("purchase");
  const decide = useGoodsReceiptDecision();
  const form = useForm<Values>({
    resolver: zodResolver(schema) as Resolver<Values>,
    defaultValues: { shortage: true, reject: false, dueDate: "", reason: "" },
  });

  useEffect(() => {
    if (!gr) return;
    const hasShortage = gr.lines.some((l) => Number(l.received) < Number(l.ordered) - Number(l.reject));
    const hasReject = gr.lines.some((l) => Number(l.reject) > 0);
    form.reset({ shortage: hasShortage, reject: hasReject, dueDate: "", reason: "" });
    decide.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat GR berubah saja
  }, [gr?.id]);

  const submit = form.handleSubmit((v) => {
    if (!gr) return;
    const actions = [v.shortage && "ship_shortage", v.reject && "replace_reject"].filter(Boolean) as ("ship_shortage" | "replace_reject")[];
    if (!actions.length) {
      form.setError("reason", { message: "purchase:errors.chooseAction" });
      return;
    }
    decide.mutate(
      { id: gr.id, action: "replacement", body: { actions, dueDate: v.dueDate, reason: v.reason } },
      {
        onSuccess: () => {
          toast.success(t("receipts.replacementSaved"));
          onClose();
        },
        onError: (error) => applyFieldErrors(form, error),
      },
    );
  });

  return (
    <FormModal
      open={gr !== null}
      onOpenChange={(o) => !o && onClose()}
      title={t("receipts.replacementTitle", { number: gr?.number ?? "" })}
      description={t("receipts.replacementHint")}
      submitLabel={t("receipts.requestReplacement")}
      onSubmit={submit}
      isSubmitting={decide.isPending}
      size="lg"
    >
      {generalError(decide.error) ? <p className="mb-4 text-sm text-danger">{generalError(decide.error)}</p> : null}
      {/* Tombol checkbox memakai kunci i18n di `purchase`; teks bebas tidak boleh literal (AGENTS.md aturan 9). */}
      <div className="grid gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register("shortage")} />
          {t("receipts.actionShortage")}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register("reject")} />
          {t("receipts.actionReject")}
        </label>
        <DateField control={form.control} name="dueDate" label={t("receipts.dueDate")} />
        <TextareaField control={form.control} name="reason" label={t("receipts.reason")} />
      </div>
    </FormModal>
  );
}
