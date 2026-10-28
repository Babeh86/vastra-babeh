/**
 * Penugasan ringan (013): pemilik tugas, prioritas, dan catatan.
 * Pemilik dipilih dari user aktif cabang yang sama dengan cabang tugas.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Input } from "@ozwals/ui";
import { FormModal } from "@ozwals/platform-ui";
import { userQueries } from "@/features/master/master.api";
import { useSaveTaskMeta, type TaskPriority, type WarehouseTask } from "../warehouse.api";
import { generalError } from "../lib";

export function TaskMetaDialog({ task, onClose }: { task: WarehouseTask | null; onClose: () => void }) {
  const { t } = useTranslation("warehouse");
  const save = useSaveTaskMeta();
  const users = userQueries.useLookup().data?.rows ?? [];
  const [assignee, setAssignee] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!task) return;
    setAssignee(task.assignee ?? "");
    setPriority(task.priority ?? "normal");
    setNote(task.note ?? "");
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat tugas berubah saja
  }, [task?.id]);

  if (!task) return null;

  // Assignee = user aktif di cabang tugas yang sama.
  const options = users.filter((u) => u.status === "aktif" && u.branchId === task.branchId);

  const submit = () => {
    save.mutate(
      { taskId: task.id, body: { assignee: assignee || undefined, priority, note: note || undefined } },
      {
        onSuccess: () => {
          toast.success(t("tasks.meta.saved"));
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <FormModal open onOpenChange={(o) => !o && onClose()} title={t("tasks.meta.title", { number: task.number })} submitLabel={t("save")} onSubmit={submit} isSubmitting={save.isPending} size="md">
      {generalError(save.error) ? <p className="mb-4 text-sm text-danger">{generalError(save.error)}</p> : null}
      <div className="grid gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("tasks.meta.assignee")}</span>
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)} data-field="assignee" className="h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm">
            <option value="">{t("tasks.meta.unassigned")}</option>
            {options.map((u) => (
              <option key={u.id} value={u.name}>{u.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("tasks.meta.priority")}</span>
          <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className="h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm">
            <option value="normal">{t("tasks.priority.normal")}</option>
            <option value="high">{t("tasks.priority.high")}</option>
            <option value="urgent">{t("tasks.priority.urgent")}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("tasks.meta.note")}</span>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </FormModal>
  );
}