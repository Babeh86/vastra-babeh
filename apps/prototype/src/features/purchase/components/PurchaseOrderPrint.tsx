/** Surat Purchase Order (di dalam `PrintPreview` yang memberi kop & nomor). */
import { useTranslation } from "react-i18next";
import { useFormatters } from "@ozwals/utils";
import type { PurchaseOrder } from "../purchase.api";

export function PurchaseOrderPrint({ po }: { po: PurchaseOrder }) {
  const { t } = useTranslation("purchase");
  const { formatDate } = useFormatters();
  const vendor = po.vendor;

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="text-xs uppercase text-muted-foreground">{t("poPrint.to")}</div>
          <div className="font-semibold">{po.vendorName}</div>
          {vendor?.address ? <div className="text-muted-foreground">{vendor.address}{vendor.city ? `, ${vendor.city}` : ""}</div> : null}
          <div className="text-muted-foreground">{[vendor?.contactName, vendor?.phone, vendor?.email].filter(Boolean).join(" · ")}</div>
          {vendor?.npwp ? <div className="text-muted-foreground">{t("poPrint.npwp", { value: vendor.npwp })}</div> : null}
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold tracking-wide">{t("poPrint.title")}</h2>
          <div>{po.number}</div>
          <div className="text-muted-foreground">{formatDate(po.orderDate)}</div>
          {po.requestNumber ? <div className="text-muted-foreground">{t("poPrint.ref", { number: po.requestNumber })}</div> : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-y border-border py-2 text-xs">
        <div>
          <div className="text-muted-foreground">{t("poPrint.shipTo")}</div>
          <div className="font-medium">{po.destinationLabel}</div>
        </div>
        <div className="text-right">
          <div className="text-muted-foreground">{t("poPrint.expected")}</div>
          <div className="font-medium">{formatDate(po.expectedDate)}</div>
          <div className="mt-1 text-muted-foreground">{t("poPrint.term")}</div>
          <div className="font-medium">
            {vendor?.paymentTermDays ?? 30} {t("poPrint.days")}
            {po.dueDate ? ` · ${t("poPrint.due", { date: formatDate(po.dueDate) })}` : ""}
          </div>
        </div>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-foreground text-left">
            <th className="py-1 pr-2">#</th>
            <th className="py-1 pr-2">{t("columns.code")}</th>
            <th className="py-1 pr-2">{t("columns.part")}</th>
            <th className="py-1 pr-2 text-right">{t("columns.qty")}</th>
            <th className="py-1 pr-2 text-right">{t("columns.price")}</th>
            <th className="py-1 text-right">{t("columns.total")}</th>
          </tr>
        </thead>
        <tbody>
          {po.lines.map((l, i) => (
            <tr key={l.id} className="border-b border-border">
              <td className="py-1 pr-2">{i + 1}</td>
              <td className="py-1 pr-2 font-mono">{l.partCode}</td>
              <td className="py-1 pr-2">{l.partName}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{l.qty} {l.uom}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{Number(l.unitPrice).toLocaleString("id-ID")}</td>
              <td className="py-1 text-right tabular-nums">{Number(l.total).toLocaleString("id-ID")}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={5} className="py-1 pr-2 text-right font-semibold">{t("columns.total")}</td>
            <td className="py-1 text-right font-semibold tabular-nums">{Number(po.total).toLocaleString("id-ID")}</td>
          </tr>
        </tbody>
      </table>

      {po.closeReason ? <p className="text-xs">{t("poPrint.closeReason", { reason: po.closeReason })}</p> : null}

      <div className="grid grid-cols-2 gap-6 pt-10 text-center text-xs">
        {(["purchasing", "vendor"] as const).map((k) => (
          <div key={k}>
            <div className="font-medium">{t(`poPrint.sign.${k}`)}</div>
            <div className="h-14" />
            <div className="border-t border-foreground pt-1">{k === "purchasing" ? po.sentBy ?? "—" : t("poPrint.nameDate")}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
