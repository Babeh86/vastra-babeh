/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Accounting — detail AP (012): asal GR, nominal, status, invoice supplier.
 * Selama "Menunggu invoice" AP belum diakui; catat nomor & tanggal invoice untuk memposting.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle } from "@phosphor-icons/react";
import { Button, Code, DateValue, FieldGroup, Money, PageLayout, Section, Status } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { usePayable } from "../accounting.api";
import { useAccountingLabels } from "../lib";
import { PostInvoiceDialog } from "../components/PostInvoiceDialog";

export function PayablePage() {
  const { t } = useTranslation("accounting");
  const navigate = useNavigate();
  const { id } = useParams();
  const labels = useAccountingLabels();
  const query = usePayable(id);
  const [posting, setPosting] = useState(false);

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <ErrorState title={t("apDetail.notFound")} />;
  const ap = query.data;

  return (
    <PageLayout
      title={ap.number}
      headerActions={
        <div className="flex items-center gap-2">
          <Status status={labels.payable(ap.status)} />
          <Button size="sm" variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft /> {t("apDetail.back")}
          </Button>
        </div>
      }
      footerActions={
        ap.status === "awaiting_invoice" ? (
          <Button size="sm" onClick={() => setPosting(true)}>
            <CheckCircle /> {t("ap.postInvoice")}
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        <Section id="head" title={t("apDetail.summary")}>
          <FieldGroup
            columns={3}
            fields={[
              { id: "vendor", label: t("columns.vendor"), value: ap.vendorName },
              { id: "po", label: t("columns.po"), value: <Code value={ap.poNumber} /> },
              { id: "gr", label: t("apDetail.gr"), value: ap.grNumber ? <Code value={ap.grNumber} /> : "—" },
              { id: "total", label: t("columns.total"), value: <Money value={ap.total} weight="medium" /> },
              { id: "paid", label: t("apDetail.paid"), value: <Money value={ap.paid || "0"} /> },
              { id: "outstanding", label: t("columns.outstanding"), value: <Money value={ap.outstanding} weight="medium" /> },
              {
                id: "term",
                label: t("apDetail.term"),
                value: (ap.paymentTermDays ?? 30) === 0 ? t("apDetail.cash") : t("apDetail.days", { count: ap.paymentTermDays ?? 30 }),
              },
              { id: "due", label: t("columns.due"), value: ap.dueDate ? <DateValue value={ap.dueDate} /> : "—" },
              { id: "status", label: t("columns.status"), value: <Status status={labels.payable(ap.status)} /> },
            ]}
          />
        </Section>

        <Section id="invoice" title={t("apDetail.invoice")}>
          {ap.invoiceNumber ? (
            <FieldGroup
              columns={2}
              fields={[
                { id: "number", label: t("ap.invoiceNumber"), value: ap.invoiceNumber },
                { id: "date", label: t("ap.invoiceDate"), value: ap.invoiceDate ? <DateValue value={ap.invoiceDate} /> : "—" },
              ]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("apDetail.noInvoice")}</p>
          )}
        </Section>
      </div>

      <PostInvoiceDialog payable={posting ? ap : null} onClose={() => setPosting(false)} />
    </PageLayout>
  );
}