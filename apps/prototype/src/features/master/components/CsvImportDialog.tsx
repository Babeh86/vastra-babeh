/**
 * Pilih berkas CSV → ImportWizard (petakan kolom, pratinjau) → kirim satu per satu ke
 * server lewat `create`, jadi validasi tetap di "server". Hasil: jumlah masuk & gagal.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ImportWizard, type ImportField } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { parseCsv } from "@ozwals/utils";
import { toast } from "sonner";

type Props<Body> = {
  open: boolean;
  onClose: () => void;
  title: string;
  fields: ImportField[];
  /** Ubah satu baris CSV (sudah dipetakan ke id field) menjadi body; lempar string bila tidak valid. */
  toBody: (row: Record<string, string>) => Body;
  create: (body: Body) => Promise<unknown>;
  onDone?: () => void;
};

export function CsvImportDialog<Body>({ open, onClose, title, fields, toBody, create, onDone }: Props<Body>) {
  const { t } = useTranslation("master");
  const [parsed, setParsed] = useState<{ columns: string[]; rows: Record<string, string>[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState<{ row: number; message: string }[]>([]);

  const remap = (row: Record<string, string>, mapping: Record<string, string>) =>
    Object.fromEntries(fields.map((f) => [f.id, mapping[f.id] ? (row[mapping[f.id]!] ?? "") : ""]));

  const validate = (row: Record<string, string>, mapping: Record<string, string>) => {
    try {
      toBody(remap(row, mapping));
      return undefined;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };

  async function commit(rows: Record<string, string>[], mapping: Record<string, string>) {
    setBusy(true);
    setError(null);
    let okCount = 0;
    const failures: { row: number; message: string }[] = [];
    for (let i = 0; i < rows.length; i += 1) {
      try {
        await create(toBody(remap(rows[i]!, mapping)));
        okCount += 1;
      } catch (e) {
        failures.push({ row: i + 1, message: e instanceof Error ? e.message : String(e) });
      }
    }
    setBusy(false);
    if (failures.length === 0) {
      toast.success(t("common.importResult", { ok: okCount, failed: 0 }));
      onDone?.();
      close();
      return;
    }
    // Baris valid tetap masuk; baris gagal dilaporkan per baris agar bisa diperbaiki.
    setFailures(failures);
    onDone?.();
  }

  function close() {
    setParsed(null);
    setError(null);
    setFailures([]);
    onClose();
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const result = parseCsv(text);
    if (!result.columns.length) setError(t("common.importEmpty"));
    else setParsed(result);
  }

  return (
    <DetailModal open={open} onOpenChange={(o) => !o && close()} title={title} size="lg">
      {error ? <MessageStrip tone="danger" className="mb-3">{error}</MessageStrip> : null}
      {failures.length > 0 ? (
        <div className="space-y-3">
          <MessageStrip tone="warning">{t("common.importPartial", { failed: failures.length })}</MessageStrip>
          <ul className="max-h-72 space-y-1 overflow-y-auto rounded-[var(--radius-card)] border border-border p-3 text-sm">
            {failures.map((f) => (
              <li key={f.row} className="flex gap-2">
                <span className="shrink-0 font-mono text-muted-foreground">{t("common.importRow", { row: f.row })}</span>
                <span className="text-danger">{f.message}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <Button size="sm" onClick={close}>
              {t("common.close")}
            </Button>
          </div>
        </div>
      ) : !parsed ? (
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border p-10 text-center text-sm text-muted-foreground hover:bg-interactive-hover">
          <span>{t("common.importPick")}</span>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      ) : (
        <ImportWizard
          sourceColumns={parsed.columns}
          fields={fields}
          rows={parsed.rows}
          validate={(row, mapping) => (busy ? undefined : validate(row, mapping))}
          onCommit={(rows, mapping) => void commit(rows, mapping)}
          onCancel={close}
        />
      )}
    </DetailModal>
  );
}
