/**
 * @floorplan P-01
 * @reference /design/floorplans/overview
 *
 * Lantai produksi untuk supervisor: status semua mesin (live), OEE shift,
 * timeline status per mesin, papan rate line repetitive, dan beban kapasitas
 * per work center minggu-minggu ke depan.
 */
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Television } from "@phosphor-icons/react";
import { Button, CapacityLoadChart, Card, LineRateBoard, MachineStatusGrid, OeeBreakdown, StateTimeline } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useMachines, useShopFloor } from "../mfg.queries";

export function ShopFloorPage() {
  const { t } = useTranslation("mfg");
  const machines = useMachines();
  const floor = useShopFloor();

  if (machines.isPending || floor.isPending) return <LoadingState variant="page" />;
  if (machines.isError || floor.isError || !floor.data) return <ErrorState title={t("floor.loadFailed")} />;
  const f = floor.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t("floor.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("floor.subtitle")}</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/manufacturing/andon">
            <Television /> {t("floor.andon")}
          </Link>
        </Button>
      </div>

      <MachineStatusGrid machines={machines.data ?? []} />

      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <OeeBreakdown title={t("floor.oee")} availability={f.oee.availability} performance={f.oee.performance} quality={f.oee.quality} losses={f.oee.losses} />
        <div className="space-y-2">
          <h2 className="text-base font-semibold">{t("floor.timeline")}</h2>
          <StateTimeline rows={f.timeline} from={f.shiftFrom} to={f.shiftTo} />
        </div>
      </div>

      <LineRateBoard line={f.lineRate.line} product={f.lineRate.product} taktSeconds={f.lineRate.taktSeconds} hours={f.lineRate.hours} />

      <div className="grid gap-4 lg:grid-cols-2">
        {f.capacity.map((c) => (
          <Card key={c.workCenter} className="p-4">
            <p className="text-sm font-medium">{t("floor.capacity", { wc: c.workCenter })}</p>
            <p className="text-xs text-muted-foreground">{t("floor.capacityHint")}</p>
            <CapacityLoadChart points={c.points} className="mt-3 aspect-auto h-56 w-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}
