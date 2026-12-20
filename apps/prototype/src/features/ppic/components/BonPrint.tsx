/** Isi cetak Bon Pengambilan (di dalam `PrintPreview` yang memberi kop & nomor). */
import { useTranslation } from "react-i18next";
import { useFormatters } from "@ozwals/utils";
import type { PpicBon } from "../ppic.api";

export function BonPrint({ bon, branchName }: { bon: PpicBon; branchName: string }) {
  const { t } = useTranslation("ppic");
  const { formatDate } = useFormatters();
  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="text-xs uppercase text-muted-foreground">{t("bonPrint.for")}</div>
          <div className="font-semibold">{branchName}</div>
          <div className="text-muted-foreground">{t("bonPrint.wo", { number: bon.woNumber })}</div>
          <div className="text-muted-foreground">{t("bonPrint.project", { number: bon.projectNumber })}</div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold tracking-wide">{t("bonPrint.title")}</h2>
          <div>{bon.number}</div>
          <div className="text-muted-foreground">{formatDate(bon.createdAt)}</div>
          <div className="text-muted-foreground">{t("bonPrint.by", { name: bon.requestedBy })}</div>
        </div>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-foreground text-left">
            <th className="py-1 pr-2">#</th>
            <th className="py-1 pr-2">{t("bonPrint.code")}</th>
            <th className="py-1 pr-2">{t("bonPrint.material")}</th>
            <th className="py-1 pr-2 text-right">{t("bonPrint.requested")}</th>
            <th className="py-1 pr-2 text-right">{t("bonPrint.issued")}</th>
            <th className="py-1 text-right">{t("bonPrint.diff")}</th>
          </tr>
        </thead>
        <tbody>
          {bon.lines.map((l, i) => {
            const issued = Number(l.issuedQty ?? 0);
            const diff = Number(l.qty) - issued;
            return (
              <tr key={l.partCode} className="border-b border-border align-top">
                <td className="py-1 pr-2">{i + 1}</td>
                <td className="py-1 pr-2 font-mono">{l.partCode}</td>
                <td className="py-1 pr-2">{l.partName}</td>
                <td className="py-1 pr-2 text-right tabular-nums">
                  {l.qty} {l.uom ?? ""}
                </td>
                <td className="py-1 pr-2 text-right tabular-nums">
                  {bon.status === "approved" ? `${issued} ${l.uom ?? ""}` : "—"}
                </td>
                <td className="py-1 text-right tabular-nums">
                  {bon.status === "approved" ? (diff > 0 ? `-${diff}` : "0") : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {bon.rejectedReason ? <p className="text-xs">{t("bonPrint.rejected", { reason: bon.rejectedReason })}</p> : null}

      <div className="grid grid-cols-3 gap-6 pt-10 text-center text-xs">
        {(["requested", "warehouse", "received"] as const).map((k) => (
          <div key={k}>
            <div className="font-medium">{t(`bonPrint.sign.${k}`)}</div>
            <div className="h-14" />
            <div className="border-t border-foreground pt-1">
              {k === "requested" ? bon.requestedBy : k === "warehouse" ? bon.issuedBy ?? t("bonPrint.nameDate") : t("bonPrint.nameDate")}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
