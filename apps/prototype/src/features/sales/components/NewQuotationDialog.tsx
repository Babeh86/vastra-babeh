/** Pop-up "Quotation baru": pilih jalur Customer atau Engineering. */
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Gear, Storefront, type Icon } from "@phosphor-icons/react";
import { DetailModal } from "@ozwals/platform-ui";

export function NewQuotationDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const go = (to: string) => {
    onClose();
    navigate(to);
  };
  return (
    <DetailModal open={open} onOpenChange={(o) => !o && onClose()} title={t("new.title")} description={t("new.description")} size="md">
      <div className="grid gap-3 sm:grid-cols-2">
        <Choice icon={Storefront} title={t("new.customer")} description={t("new.customerHint")} onClick={() => go("/sales/quotations/new?kind=customer")} />
        <Choice icon={Gear} title={t("new.engineering")} description={t("new.engineeringHint")} onClick={() => go("/sales/price-requests?new=1")} />
      </div>
    </DetailModal>
  );
}

function Choice({ icon: Glyph, title, description, onClick }: { icon: Icon; title: string; description: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-start gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 text-left transition-colors hover:border-primary/50 hover:bg-interactive-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
    >
      <span className="grid size-10 place-items-center rounded-[var(--radius-button)] bg-primary/12 text-primary">
        <Glyph size={22} weight="duotone" />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{description}</span>
      </span>
    </button>
  );
}
