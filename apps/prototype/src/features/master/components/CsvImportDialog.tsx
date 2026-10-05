/**
 * Pilih berkas CSV → ImportWizard (petakan kolom, pratinjau) → kirim satu per satu ke
 * server lewat `create`, jadi validasi tetap di "server". Hasil: jumlah masuk & gagal.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ImportWizard, type ImportField } from "@ozwals/ui";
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
    let failCount = 0;
    for (const row of rows) {
      try {
        await create(toBody(remap(row, mapping)));
        okCount += 1;
      } catch {
        failCount += 1;
      }
    }
    setBusy(false);
    toast.success(t("common.importResult", { ok: okCount, failed: failCount }));
    onDone?.();
    close();
  }

  function close() {
    setParsed(null);
    setError(null);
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
      {!parsed ? (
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
