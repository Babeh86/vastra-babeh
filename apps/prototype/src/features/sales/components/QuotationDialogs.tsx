/** Dialog aksi quotation: Close (Won) dengan PO customer, Lost dengan alasan, catatan approval. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Input, Textarea } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { LOST_REASONS } from "../sales.api";

const fieldError = (error: unknown, field: string) => (error instanceof ApiError ? error.fieldErrors?.[field]?.[0] : undefined);
const general = (error: unknown) => (error && !(error instanceof ApiError && error.fieldErrors) ? (error as Error).message : null);

export function WinDialog({ open, onClose, onSubmit, pending, error }: { open: boolean; onClose: () => void; onSubmit: (po: { number: string; date: string; fileName: string }) => void; pending: boolean; error: unknown }) {
  const { t } = useTranslation("sales");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [fileName, setFileName] = useState("");
  return (
    <FormModal open={open} onOpenChange={(o) => !o && onClose()} title={t("win.title")} description={t("win.description")} submitLabel={t("win.submit")} onSubmit={() => onSubmit({ number, date, fileName })} isSubmitting={pending} size="md">
      {general(error) ? <MessageStrip className="mb-3" tone="danger">{general(error)}</MessageStrip> : null}
      <div className="space-y-4 text-sm">
        <label className="block">
          <span className="mb-2 block font-medium">{t("win.poNumber")}</span>
          <Input value={number} onChange={(e) => setNumber(e.target.value)} />
          <Err text={fieldError(error, "number")} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("win.poDate")}</span>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Err text={fieldError(error, "date")} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("win.poFile")}</span>
          <input type="file" accept=".pdf,image/*" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")} className="block w-full text-sm" />
          {fileName ? <span className="mt-1 block text-xs text-muted-foreground">{fileName}</span> : null}
          <Err text={fieldError(error, "fileName")} />
        </label>
      </div>
    </FormModal>
  );
}

export function LoseDialog({ open, onClose, onSubmit, pending, error }: { open: boolean; onClose: () => void; onSubmit: (v: { reason: string; note: string }) => void; pending: boolean; error: unknown }) {
  const { t } = useTranslation("sales");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  return (
    <FormModal open={open} onOpenChange={(o) => !o && onClose()} title={t("lose.title")} submitLabel={t("lose.submit")} onSubmit={() => onSubmit({ reason, note })} isSubmitting={pending} size="md">
      {general(error) ? <MessageStrip className="mb-3" tone="danger">{general(error)}</MessageStrip> : null}
      <div className="space-y-4 text-sm">
        <fieldset>
          <legend className="mb-2 font-medium">{t("lose.reason")}</legend>
          <div className="grid gap-2">
            {LOST_REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2">
                <input type="radio" name="lost-reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                {t(`lostReason.${r}`)}
              </label>
            ))}
          </div>
          <Err text={fieldError(error, "reason")} />
        </fieldset>
        <label className="block">
          <span className="mb-2 block font-medium">{t("lose.note")}</span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </FormModal>
  );
}

export function NoteDialog({ open, title, label, submitLabel, required, onClose, onSubmit, pending, error }: { open: boolean; title: string; label: string; submitLabel: string; required?: boolean; onClose: () => void; onSubmit: (note: string) => void; pending: boolean; error: unknown }) {
  const [note, setNote] = useState("");
  return (
    <FormModal open={open} onOpenChange={(o) => !o && onClose()} title={title} submitLabel={submitLabel} submitDisabled={required && !note.trim()} onSubmit={() => onSubmit(note)} isSubmitting={pending} size="md">
      {general(error) ? <MessageStrip className="mb-3" tone="danger">{general(error)}</MessageStrip> : null}
      <label className="block text-sm">
        <span className="mb-2 block font-medium">{label}</span>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        <Err text={fieldError(error, "note")} />
      </label>
    </FormModal>
  );
}

function Err({ text }: { text?: string }) {
  return text ? <span className="mt-1 block text-xs text-danger">{text}</span> : null;
}
