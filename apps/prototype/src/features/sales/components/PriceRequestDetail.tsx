/** Detail permintaan estimasi — dibuka saat baris di daftar diklik. */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FileText, Paperclip } from "@phosphor-icons/react";
import { Code, FieldGroup, Qty, Section, Status } from "@ozwals/ui";
import { DetailModal } from "@ozwals/platform-ui";
import { referenceQueries } from "@/features/master/master.api";
import { useCustomers, useSalesLabels } from "../lib";
import type { PriceRequest } from "../sales.api";
import { HppReference } from "./HppReference";

export function PriceRequestDetail({ pr, onClose, footer }: { pr: PriceRequest | null; onClose: () => void; footer?: ReactNode }) {
  const { t } = useTranslation("sales");
  const labels = useSalesLabels();
  const customers = useCustomers();
  const materials = referenceQueries.materials.useLookup().data?.rows ?? [];
  if (!pr) return null;
  const material = materials.find((m) => m.id === pr.materialId);

  return (
    <DetailModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={pr.number}
      description={pr.title}
      status={<Status status={labels.prStatus(pr.status)} />}
      footer={footer}
      size="lg"
    >
      <div className="space-y-5">
        <Section id="info" title={t("priceRequest.detail")} variant="plain">
          <FieldGroup
            columns={2}
            fields={[
              { id: "customer", label: t("editor.customer"), value: customers.nameOf(pr.customerId) },
              { id: "sales", label: t("priceRequest.requestedBy"), value: pr.salesName },
              { id: "qty", label: t("editor.qty"), value: <Qty value={pr.qty} inline align="start" /> },
              { id: "material", label: t("priceRequest.material"), value: material?.name ?? "—" },
              { id: "number", label: t("columns.number"), value: <Code value={pr.number} /> },
              ...(pr.note ? [{ id: "note", label: t("priceRequest.note"), value: pr.note, wide: true }] : []),
            ]}
          />
        </Section>

        <Section id="files" title={t("priceRequest.files")} variant="plain">
          {pr.files.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("priceRequest.filesEmpty")}</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {pr.files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-[var(--radius-input)] border border-border px-2 py-1">
                  {f.type.startsWith("image/") ? <FileText className="text-muted-foreground" /> : <Paperclip className="text-muted-foreground" />}
                  <span className="flex-1 truncate">{f.name}</span>
                  <span className="text-xs text-muted-foreground">{Math.max(1, Math.round(f.size / 1024))} KB</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {pr.estimate ? <HppReference estimate={pr.estimate} requestNumber={pr.number} /> : null}
      </div>
    </DetailModal>
  );
}
