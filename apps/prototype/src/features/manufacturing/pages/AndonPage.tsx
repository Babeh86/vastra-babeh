/**
 * @floorplan P-07
 * @reference /design/floorplans/terminal
 *
 * Andon untuk TV di lantai pabrik: layar penuh, huruf besar, berganti slide
 * sendiri (mesin → OEE & timeline → rate line). Data diperbarui otomatis.
 */
import { useTranslation } from "react-i18next";
import { LineRateBoard, MachineStatusGrid, OeeBreakdown, StateTimeline, Wallboard } from "@ozwals/ui";
import { LoadingState } from "@ozwals/platform-ui";
import { useMachines, useShopFloor } from "../mfg.queries";

export function AndonPage() {
  const { t } = useTranslation("mfg");
  const machines = useMachines();
  const floor = useShopFloor();
  if (!machines.data || !floor.data) return <LoadingState variant="page" />;
  const f = floor.data;

  return (
    <Wallboard
      title={t("andon.title")}
      rotateSeconds={15}
      slides={[
        { id: "machines", title: t("andon.machines"), content: <MachineStatusGrid machines={machines.data} size="large" /> },
        {
          id: "oee",
          title: t("andon.performance"),
          content: (
            <div className="grid gap-4 xl:grid-cols-[26rem_1fr]">
              <OeeBreakdown availability={f.oee.availability} performance={f.oee.performance} quality={f.oee.quality} losses={f.oee.losses} className="text-lg" />
              <StateTimeline rows={f.timeline} from={f.shiftFrom} to={f.shiftTo} />
            </div>
          ),
        },
        { id: "line", title: f.lineRate.line, content: <LineRateBoard line={f.lineRate.line} product={f.lineRate.product} taktSeconds={f.lineRate.taktSeconds} hours={f.lineRate.hours} /> },
      ]}
    />
  );
}
