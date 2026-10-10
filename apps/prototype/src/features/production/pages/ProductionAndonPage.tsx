/**
 * @floorplan P-08 — Initial page: read-only, no chrome, no money.
 * @reference /design/floorplans/initial-page
 *
 * Layar lantai pabrik (andon) — hanya baca, tanpa data biaya/harga/customer.
 * PPIC membagikan tautannya; siapa pun dengan tautan boleh melihat.
 */
import { useTranslation } from "react-i18next";
import { WarningCircle } from "@phosphor-icons/react";
import { PageShell, Qty, Status, Surface } from "@ozwals/ui";
import { useMachineStatuses, useProductionWorkOrders } from "../production.api";
import { useProductionLabels } from "../lib";

export function ProductionAndonPage() {
  const { t } = useTranslation("production");
  const labels = useProductionLabels();
  const machines = useMachineStatuses();
  const workOrders = useProductionWorkOrders({ filter: { status: "in_progress" } });
  const running = workOrders.data?.rows ?? [];

  return (
    <PageShell
      variant="detail"
      title={t("andon.title")}
      cards={[
        {
          label: t("andon.running"),
          value: String(running.length),
          icon: WarningCircle,
          tone: "info",
        },
        {
          label: t("andon.machines"),
          value: String((machines.data ?? []).filter((m) => m.state === "running").length),
          icon: WarningCircle,
          tone: "success",
        },
        {
          label: t("andon.stopped"),
          value: String((machines.data ?? []).filter((m) => m.state === "down").length),
          icon: WarningCircle,
          tone: "danger",
        },
      ]}
    >
      <Surface padding="none">
        <ul className="divide-y divide-border">
          {running.map((wo) => (
            <li key={wo.id} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="truncate font-medium">{wo.subAssembly}</p>
                <p className="text-sm text-muted-foreground">{wo.number}</p>
              </div>
              <Qty value={wo.qtyGood} uom={`/ ${wo.qtyTarget}`} size="display" />
            </li>
          ))}
          {running.length === 0 ? (
            <li className="px-5 py-6 text-sm text-muted-foreground">{t("andon.empty")}</li>
          ) : null}
        </ul>
      </Surface>

      <Surface padding="none" className="mt-4">
        <ul className="divide-y divide-border">
          {(machines.data ?? []).map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-4 px-5 py-3">
              <span className="font-medium">{m.name}</span>
              <Status status={labels.machine(m.state)} />
            </li>
          ))}
        </ul>
      </Surface>
    </PageShell>
  );
}
