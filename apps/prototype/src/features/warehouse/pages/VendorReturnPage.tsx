/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Gudang — Detail retur reject ke vendor: baris barang, kirim (stok reject −), hapus draft, cetak.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, PaperPlaneTilt, Printer, Trash } from "@phosphor-icons/react";
import { Badge, Button, Code, DateValue, PageLayout, Qty, Section, Status } from "@ozwals/ui";
import { ConfirmDialog, ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { PrintPreview } from "@/features/settings/components/DocumentPrint";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useVendorReturn, useVendorReturnMutation } from "../warehouse.api";
import { VendorReturnPrint } from "../components/VendorReturnPrint";

const TONE: Record<"draft" | "sent", "warning" | "success"> = { draft: "warning", sent: "success" };

export function VendorReturnPage() {
  const { id } = useParams();
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const { formatDate, formatTime } = useFormatters();
  const query = useVendorReturn(id);
  const mutate = useVendorReturnMutation();
  const [printing, setPrinting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const ret = query.data;

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !ret) return <ErrorState title={t("vret.notFound")} description={query.error?.message} />;

  const isDraft = ret.status === "draft";

  return (
    <PageLayout
      title={ret.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={{ id: ret.status, label: t(`vret.status.${ret.status}`), tone: TONE[ret.status] }} />
          <Button size="sm" variant="outline" onClick={() => setPrinting(true)}>
            <Printer /> {t("vret.print.button")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => navigate("/warehouse/returns")}>
            <ArrowLeft /> {t("bonDetail.back")}
          </Button>
        </div>
      }
      banner={
        <>
          {mutate.error ? <MessageStrip tone="danger">{mutate.error.message}</MessageStrip> : null}
          {isDraft ? <MessageStrip tone="info">{t("vret.banner.draft")}</MessageStrip> : <MessageStrip tone="success">{t("vret.banner.sent", { by: ret.sentBy ?? "—", at: ret.sentAt ? `${formatDate(ret.sentAt)} ${formatTime(ret.sentAt)}` : "—" })}</MessageStrip>}
        </>
      }
      footerActions={
        <div className="flex flex-wrap justify-end gap-2">
          {isDraft ? (
            <>
              <Button size="sm" variant="ghost" onClick={() => setDeleting(true)}>
                <Trash /> {t("vret.delete")}
              </Button>
              <Button
                size="sm"
                disabled={mutate.isPending}
                onClick={() => mutate.mutate({ id: ret.id, action: "send" }, { onSuccess: () => toast.success(t("vret.sentToast")) })}
              >
                <PaperPlaneTilt /> {t("vret.send")}
              </Button>
            </>
          ) : null}
        </div>
      }
      aside={
        <div className="space-y-6">
          <Section id="summary" title={t("vret.summary")} variant="plain">
            <dl className="space-y-2 text-sm">
              <Row label={t("vret.vendor")} value={ret.vendorName} />
              <Row label={t("vret.poLabel")} value={<Code value={ret.poNumber} />} />
              <Row label={t("vret.gr")} value={<Code value={ret.grNumber} />} />
              <Row label={t("vret.branch")} value={refs.branchName(ret.branchId)} />
              <Row label={t("vret.createdBy")} value={ret.createdBy} />
              <Row label={t("vret.createdAt")} value={<DateValue value={ret.createdAt} />} />
            </dl>
          </Section>
        </div>
      }
    >
      <div className="space-y-6">
        <Section id="lines" title={t("vret.lines")} flush>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("vret.print.code")}</th>
                  <th className="py-2 pr-3 font-medium">{t("vret.print.material")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("vret.rejected")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("vret.returned")}</th>
                </tr>
              </thead>
              <tbody>
                {ret.lines.map((l) => (
                  <tr key={l.partCode} className="border-t border-border">
                    <td className="px-4 py-2"><Code value={l.partCode} /></td>
                    <td className="py-2 pr-3">{l.partName}</td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Qty value={l.qtyRejected} /></td>
                    <td className="py-2 pr-4 text-right tabular-nums"><Qty value={l.qty} weight="medium" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {ret.note ? (
          <Section id="note" title={t("vret.note")}>
            <p className="text-sm text-muted-foreground">{ret.note}</p>
          </Section>
        ) : null}

        <p className="text-xs text-muted-foreground">{t("vret.hint")}</p>
        <Badge variant="outline">{t("vret.sourceGr", { number: ret.grNumber })}</Badge>
      </div>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("vret.deleteTitle")}
        description={t("vret.deleteDescription", { number: ret.number })}
        confirmLabel={t("vret.delete")}
        tone="danger"
        isPending={mutate.isPending}
        onConfirm={() => mutate.mutate({ id: ret.id, action: "delete" }, { onSuccess: () => { setDeleting(false); toast.success(t("vret.deleted")); navigate("/warehouse/returns"); } })}
      />
      <PrintPreview open={printing} onClose={() => setPrinting(false)} documentNumber={ret.number}>
        <VendorReturnPrint ret={ret} branchName={refs.branchName(ret.branchId)} />
      </PrintPreview>
    </PageLayout>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
