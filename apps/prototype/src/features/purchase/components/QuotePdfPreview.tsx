/**
 * @floorplan P-06 — Analytical report: a measure over a dimension.
 * @reference /design/floorplans/analytical-report
 *
 * Pratinjau penawaran vendor: PDF asli bila tersedia, atau halaman hasil baca + koreksi Purchasing.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FilePdf, Sparkle } from "@phosphor-icons/react";
import { Badge, Button, Code, Input, Money } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { useCorrectQuoteSubmission, type QuoteSubmission } from "../quote-terminal.api";

export function QuotePdfPreview({
  submission,

  requestNumber,
  onClose,
  onSaved,
}: {
  submission: QuoteSubmission | null;
  requestNumber: string;
  onClose: () => void;
  onSaved?: (next: QuoteSubmission) => void;
}) {
  const { t } = useTranslation("purchase");
  const { formatDate, formatTime } = useFormatters();
  const correct = useCorrectQuoteSubmission();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [lead, setLead] = useState("0");
  const [term, setTerm] = useState("0");
  const [pdfBroken, setPdfBroken] = useState(false);

  useEffect(() => {
    if (!submission) return;
    setPrices(Object.fromEntries(submission.items.map((i) => [i.partCode, i.unitPrice])));
    setLead(String(submission.leadTimeDays));
    setTerm(String(submission.paymentTermDays));
    setPdfBroken(false);
  }, [submission]);

  if (!submission) return null;

  const isPdf = !!submission.fileDataUrl && submission.fileDataUrl.startsWith("data:application/pdf") && !pdfBroken;
  const total = submission.items.reduce((n, i) => n + Number(i.qty) * Number(prices[i.partCode] ?? i.unitPrice), 0);

  return (
    <DetailModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={submission.fileName}
      description={t("preview.from", { vendor: submission.vendorName, request: requestNumber })}
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {submission.corrected
              ? t("preview.correctedBy", { by: submission.correctedBy ?? "—", at: submission.correctedAt ? `${formatDate(submission.correctedAt)} ${formatTime(submission.correctedAt)}` : "—" })
              : t("preview.notCorrected")}
          </span>
          <Button
            size="sm"
            disabled={correct.isPending}
            onClick={() =>
              correct.mutate(
                {
                  quoteId: submission.id,
                  body: {
                    items: submission.items.map((i) => ({ partCode: i.partCode, unitPrice: prices[i.partCode] ?? i.unitPrice })),
                    leadTimeDays: Number(lead || 0),
                    paymentTermDays: Number(term || 0),
                  },
                },
                {
                  onSuccess: (next) => {
                    toast.success(t("preview.saved"));
                    onSaved?.(next);
                    onClose();
                  },
                },
              )
            }
          >
            {t("preview.save")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {correct.error ? <MessageStrip tone="danger">{correct.error.message}</MessageStrip> : null}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="info" size="compact">
            <span className="inline-flex items-center gap-1"><Sparkle /> {t("preview.readBySystem", { pct: Math.round((submission.confidence ?? 0) * 100) })}</span>
          </Badge>
          {submission.vendorCorrected ? <Badge variant="warning" size="compact">{t("preview.vendorCorrected")}</Badge> : null}
          {submission.corrected ? <Badge variant="success" size="compact">{t("preview.purchasingCorrected")}</Badge> : null}
        </div>

        {submission.notes?.length ? (
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
            {submission.notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        ) : null}

        {/* PDF asli */}
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-sm font-medium"><FilePdf /> {t("preview.originalPdf")}</p>
          {isPdf ? (
            <object data={submission.fileDataUrl} type="application/pdf" className="h-[420px] w-full rounded-[var(--radius-card)] border border-border" onError={() => setPdfBroken(true)}>
              <iframe title={submission.fileName} src={submission.fileDataUrl} className="h-[420px] w-full rounded-[var(--radius-card)] border border-border" />
            </object>
          ) : (
            <p className="text-xs text-muted-foreground">{t("preview.noPdfFile")}</p>
          )}
          {submission.fileDataUrl ? (
            <a href={submission.fileDataUrl} download={submission.fileName} className="mt-1 inline-block text-xs text-primary underline-offset-2 hover:underline">
              {t("preview.download")}
            </a>
          ) : null}
        </div>

        {/* Hasil baca + koreksi per item */}
        <div>
          <p className="mb-1 text-sm font-medium">{t("preview.readResult")}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 pr-3 font-medium">{t("columns.code")}</th>
                  <th className="py-1 pr-3 font-medium">{t("columns.part")}</th>
                  <th className="py-1 pr-3 text-right font-medium">{t("columns.qty")}</th>
                  <th className="py-1 pr-3 text-right font-medium">{t("preview.unitPrice")}</th>
                  <th className="py-1 text-right font-medium">{t("columns.total")}</th>
                </tr>
              </thead>
              <tbody>
                {submission.items.map((l) => {
                  const price = prices[l.partCode] ?? l.unitPrice;
                  return (
                    <tr key={l.partCode} className="border-t border-border">
                      <td className="py-1 pr-3"><Code value={l.partCode} /></td>
                      <td className="py-1 pr-3">{l.partName}</td>
                      <td className="py-1 pr-3 text-right tabular-nums">{l.qty} {l.uom}</td>
                      <td className="py-1 pr-3 text-right">
                        <Input
                          aria-label={`${l.partCode} ${t("preview.unitPrice")}`}
                          inputMode="decimal"
                          value={price}
                          onChange={(e) => setPrices((cur) => ({ ...cur, [l.partCode]: e.target.value.replace(/[^\d.]/g, "") }))}
                          className="ml-auto w-28 text-right tabular-nums"
                        />
                      </td>
                      <td className="py-1 text-right tabular-nums">
                        <Money value={String(Math.round(Number(l.qty) * Number(price || 0)))} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1 block text-xs text-muted-foreground">{t("terminal.leadTime")}</span>
              <Input inputMode="numeric" value={lead} onChange={(e) => setLead(e.target.value.replace(/\D/g, ""))} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs text-muted-foreground">{t("terminal.term")}</span>
              <Input inputMode="numeric" value={term} onChange={(e) => setTerm(e.target.value.replace(/\D/g, ""))} />
            </label>
            <div className="rounded-[var(--radius-input)] border border-border bg-surface-muted/40 px-3 py-2">
              <p className="text-xs text-muted-foreground">{t("columns.total")}</p>
              <p className="text-base font-semibold tabular-nums"><Money value={String(Math.round(total))} /></p>
            </div>
          </div>
        </div>

        <p className="text-center text-[10px] text-muted-foreground">{t("preview.simulated", { file: submission.fileName })}</p>
      </div>
    </DetailModal>
  );
}
