/** Dialog jadwalkan ulang Work Order — dua tanggal, dengan pratinjau hari kerja. */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import type { WorkOrder } from "../ppic.api";
import { isWorkingDay } from "@/features/settings/calendar";
import type { WorkCalendar } from "@/features/settings/settings.api";

export function RescheduleDialog({
  wo,
  calendar,
  open,
  onClose,
  onSubmit,
  pending,
  error,
}: {
  wo: WorkOrder | null;
  calendar?: WorkCalendar;
  open: boolean;
  onClose: () => void;
  onSubmit: (body: { planStart: string; planFinish: string }) => void;
  pending: boolean;
  error: unknown;
}) {
  const { t } = useTranslation("ppic");
  const [start, setStart] = useState("");
  const [finish, setFinish] = useState("");

  useEffect(() => {
    if (open && wo) {
      setStart(wo.planStart);
      setFinish(wo.planFinish);
    }
  }, [open, wo]);

  const general = error instanceof ApiError ? error.message : error ? String((error as Error).message ?? error) : null;
  const fe = (field: string) => (error instanceof ApiError ? error.fieldErrors?.[field]?.[0] : undefined);
  const invalid = !start || !finish || finish < start;

  return (
    <FormModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("reschedule.title")}
      description={wo ? t("reschedule.description", { number: wo.number }) : undefined}
      submitLabel={t("reschedule.save")}
      submitDisabled={invalid}
      isSubmitting={pending}
      size="md"
      onSubmit={() => onSubmit({ planStart: start, planFinish: finish })}
    >
      {general ? <MessageStrip className="mb-3" tone="danger">{general}</MessageStrip> : null}
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block font-medium">{t("reschedule.start")}</span>
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          {fe("planStart") ? <span className="mt-1 block text-xs text-danger">{fe("planStart")}</span> : null}
          {calendar && start && !isWorkingDay(calendar, start) ? (
            <span className="mt-1 block text-xs text-warning-on-tint">{t("reschedule.notWorkingDay")}</span>
          ) : null}
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("reschedule.finish")}</span>
          <Input type="date" value={finish} onChange={(e) => setFinish(e.target.value)} />
          {fe("planFinish") ? <span className="mt-1 block text-xs text-danger">{fe("planFinish")}</span> : null}
        </label>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("reschedule.hint")}</p>
    </FormModal>
  );
}
