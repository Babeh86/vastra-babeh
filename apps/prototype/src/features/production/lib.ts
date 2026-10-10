/** Label & status Production → descriptor untuk `<Status>`. */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StatusDescriptor } from "@ozwals/ui";
import type { MachineStatus, OperationStatus, WoRunStatus } from "./production.api";

const WO_TONE: Record<WoRunStatus, StatusDescriptor["tone"]> = {
  released: "info",
  in_progress: "warning",
  done: "success",
};
const OP_TONE: Record<OperationStatus, StatusDescriptor["tone"]> = {
  pending: "neutral",
  running: "info",
  paused: "warning",
  done: "success",
};
const MACHINE_TONE: Record<MachineStatus["state"], StatusDescriptor["tone"]> = {
  running: "success",
  idle: "neutral",
  down: "danger",
};

export function useProductionLabels() {
  const { t } = useTranslation("production");
  return useMemo(
    () => ({
      wo: (s: WoRunStatus): StatusDescriptor => ({
        id: s,
        label: t(`woStatus.${s}`),
        tone: WO_TONE[s],
      }),
      op: (s: OperationStatus): StatusDescriptor => ({
        id: s,
        label: t(`opStatus.${s}`),
        tone: OP_TONE[s],
      }),
      machine: (s: MachineStatus["state"]): StatusDescriptor => ({
        id: s,
        label: t(`machineState.${s}`),
        tone: MACHINE_TONE[s],
      }),
    }),
    [t],
  );
}
