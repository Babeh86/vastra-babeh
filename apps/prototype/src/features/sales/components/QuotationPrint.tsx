/** Isi PDF penawaran (di dalam `PrintPreview` yang memberi kop & nomor). */
import { useTranslation } from "react-i18next";
import { Money, Qty } from "@ozwals/ui";
import { useFormatters } from "@ozwals/utils";
import type { Customer } from "@/features/master/master.api";
import type { Quotation, QuotationLine } from "../sales.api";

const GROUPS: { key: "parts" | "services" | "custom"; types: QuotationLine["type"][] }[] = [
  { key: "parts", types: ["part", "item"] },
  { key: "services", types: ["service"] },
  { key: "custom", types: ["custom"] },
];

export function QuotationPrint({ q, customer, readyText }: { q: Quotation; customer?: Customer; readyText: (line: QuotationLine) => string }) {
  const { t } = useTranslation("sales");
  const { formatDate } = useFormatters();
  let n = 0;
  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="text-xs uppercase text-muted-foreground">{t("print.to")}</div>
          <div className="font-semibold">{customer?.name}</div>
          {customer?.contactName ? <div>{t("print.attn", { name: customer.contactName })}</div> : null}
          <div className="text-muted-foreground">{[customer?.address, customer?.city].filter(Boolean).join(", ")}</div>
          <div className="text-muted-foreground">{[customer?.phone, customer?.email].filter(Boolean).join(" · ")}</div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold tracking-wide">{t("print.title")}</h2>
          <div>{q.displayNumber}</div>
          <div className="text-muted-foreground">{formatDate(q.date)}</div>
          <div className="text-muted-foreground">{t("print.validUntil", { date: formatDate(q.validUntil) })}</div>
        </div>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-foreground text-left">
            <th className="py-1 pr-2">#</th>
            <th className="py-1 pr-2">{t("print.item")}</th>
            <th className="py-1 pr-2 text-right">{t("print.qty")}</th>
            <th className="py-1 pr-2 text-right">{t("print.unitPrice")}</th>
            <th className="py-1 pr-2 text-right">{t("print.amount")}</th>
            {q.kind === "customer" ? <th className="py-1">{t("print.remark")}</th> : null}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((g) => {
            const lines = q.lines.filter((l) => g.types.includes(l.type));
            if (!lines.length) return null;
            return [
              q.kind === "customer" ? (
                <tr key={`${g.key}-h`}>
                  <td colSpan={6} className="pb-1 pt-3 font-semibold">
                    {t(`groups.${g.key}`)}
                  </td>
                </tr>
              ) : null,
              ...lines.map((l) => (
                <tr key={l.id} className="border-b border-border align-top">
                  <td className="py-1 pr-2">{++n}</td>
                  <td className="py-1 pr-2">{l.name}</td>
                  <td className="py-1 pr-2 text-right">
                    <Qty value={l.qty} uom={l.uom} />
                  </td>
                  <td className="py-1 pr-2 text-right">
                    <Money value={l.unitPrice} />
                  </td>
                  <td className="py-1 pr-2 text-right">
                    <Money value={l.amount} />
                  </td>
                  {q.kind === "customer" ? <td className="py-1">{l.type === "part" ? readyText(l) : ""}</td> : null}
                </tr>
              )),
            ];
          })}
        </tbody>
      </table>

      <div className="ml-auto w-72 space-y-1">
        <Row label={t("totals.subtotal")} value={<Money value={q.totals.subtotal} />} />
        {Number(q.discountPct) > 0 ? <Row label={t("totals.discount", { pct: Number(q.discountPct) })} value={<Money value={`-${q.totals.discount}`} />} /> : null}
        {Number(q.discountPct) > 0 ? <Row label={t("totals.dpp")} value={<Money value={q.totals.dpp} />} /> : null}
        {q.ppn ? <Row label={t("totals.ppn")} value={<Money value={q.totals.ppnAmount} />} /> : null}
        <div className="border-t border-foreground pt-1 font-semibold">
          <Row label={t("totals.total")} value={<Money value={q.totals.total} weight="semibold" />} />
        </div>
        {!q.ppn ? <div className="text-xs text-muted-foreground">{t("totals.excludePpn")}</div> : null}
      </div>

      <div>
        <div className="mb-1 font-semibold">{t("terms.title")}</div>
        <ol className="list-decimal space-y-0.5 pl-5">
          {q.kind === "customer" ? (
            <>
              {q.terms.indent ? <li>{t("terms.indentLine", { value: q.terms.indent })}</li> : null}
              {q.terms.workDuration ? <li>{t("terms.workLine", { value: q.terms.workDuration })}</li> : null}
            </>
          ) : (
            <>
              {q.terms.minOrder ? <li>{t("terms.minOrderLine", { value: q.terms.minOrder })}</li> : null}
              {q.terms.deliveryTime ? <li>{t("terms.deliveryLine", { value: q.terms.deliveryTime })}</li> : null}
            </>
          )}
          <li>{q.terms.paymentDays ? t("terms.paymentLine", { days: q.terms.paymentDays }) : t("terms.cashLine")}</li>
          <li>{t("terms.validityLine", { days: q.terms.validityDays })}</li>
          {q.notes ? <li>{q.notes}</li> : null}
        </ol>
      </div>

      <div className="pt-6">
        <p>{t("print.thanks")}</p>
        <div className="mt-14 inline-block min-w-48 border-t border-foreground pt-1">
          <div className="font-semibold">{q.salesName}</div>
          <div className="text-muted-foreground">{t("print.salesTitle")}</div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
