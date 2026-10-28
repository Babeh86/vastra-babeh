/**
 * Cetak dokumen: kop surat dari Settings → Profil perusahaan, dan pratinjau layar penuh di atas
 * `PrintSheet` yang menjadi satu-satunya bagian tercetak (`data-print-root`). Dipakai opname
 * sekarang, nanti quotation, surat jalan, PO, invoice.
 */
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X } from "@phosphor-icons/react";
import { Button, PrintSheet } from "@ozwals/ui";
import { useFormatters } from "@ozwals/utils";
import { useSettings } from "../settings.api";

export function Letterhead() {
  const company = useSettings("company").data;
  if (!company) return null;
  return (
    <div className="space-y-2">
      {company.logoUrl ? (
        <img src={company.logoUrl} alt="" className="h-16 w-auto max-w-[200px] object-contain object-left" />
      ) : null}
      <div className="text-sm">
        <div className="text-base font-semibold">{company.name}</div>
        <div className="text-muted-foreground">{company.address}</div>
        <div className="text-muted-foreground">
          {[company.phone, company.email, company.npwp ? `NPWP ${company.npwp}` : ""].filter(Boolean).join(" · ")}
        </div>
      </div>
    </div>
  );
}

export function PrintPreview({ open, onClose, documentNumber, children }: { open: boolean; onClose: () => void; documentNumber: string; children: ReactNode }) {
  const { t } = useTranslation("settings");
  const { formatDateTime } = useFormatters();
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] overflow-auto bg-background p-4 print:p-0" data-print-root>
      <div className="mx-auto mb-3 flex max-w-[210mm] justify-end print:hidden">
        <Button size="sm" variant="ghost" onClick={onClose}>
          <X />
          {t("print.close")}
        </Button>
      </div>
      <PrintSheet letterhead={<Letterhead />} documentNumber={documentNumber} printedAt={formatDateTime(new Date())} onPrint={() => window.print()} labels={{ page: t("print.page"), print: t("print.print"), printedAt: t("print.printedAt") }}>
        {children}
      </PrintSheet>
    </div>,
    document.body,
  );
}
