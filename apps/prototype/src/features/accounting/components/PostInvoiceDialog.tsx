/**
 * Catat invoice supplier (012): nomor & tanggal invoice. AP menjadi diposting (diakui)
 * dan jatuh tempo = tanggal invoice + termin PO. Tidak ada upload file.
 */
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { DateField, TextField } from "@ozwals/ui";
import { FormModal } from "@ozwals/platform-ui";
import { applyFieldErrors, generalError } from "@/features/warehouse/lib";
import { usePostPayable, type Payable } from "../accounting.api";

const schema = z.object({
  invoiceNumber: z.string().trim().min(1, "accounting:errors.required"),
  invoiceDate: z.string().min(1, "accounting:errors.required"),
});
type Values = z.infer<typeof schema>;

export function PostInvoiceDialog({ payable, onClose }: { payable: Payable | null; onClose: () => void }) {
  const { t } = useTranslation("accounting");
  const post = usePostPayable();
  const form = useForm<Values>({ resolver: zodResolver(schema) as Resolver<Values>, defaultValues: { invoiceNumber: "", invoiceDate: "" } });

  useEffect(() => {
    if (!payable) return;
    form.reset({ invoiceNumber: "", invoiceDate: "" });
    post.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat tagihan berubah saja
  }, [payable?.id]);

  const submit = form.handleSubmit((v) => {
    if (!payable) return;
    post.mutate(
      { id: payable.id, body: { invoiceNumber: v.invoiceNumber, invoiceDate: v.invoiceDate } },
      {
        onSuccess: () => {
          toast.success(t("ap.posted"));
          onClose();
        },
        onError: (error) => applyFieldErrors(form, error),
      },
    );
  });

  return (
    <FormModal
      open={payable !== null}
      onOpenChange={(o) => !o && onClose()}
      title={t("ap.postTitle", { number: payable?.number ?? "" })}
      description={t("ap.postHint", { days: payable?.paymentTermDays ?? 0 })}
      submitLabel={t("ap.postInvoice")}
      onSubmit={submit}
      isSubmitting={post.isPending}
      size="md"
    >
      {generalError(post.error) ? <p className="mb-4 text-sm text-danger">{generalError(post.error)}</p> : null}
      <div className="grid gap-4">
        <TextField control={form.control} name="invoiceNumber" label={t("ap.invoiceNumber")} />
        <DateField control={form.control} name="invoiceDate" label={t("ap.invoiceDate")} />
      </div>
    </FormModal>
  );
}
