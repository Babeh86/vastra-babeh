import { Upload } from "@phosphor-icons/react";
import { Input } from "../input";
import { Label } from "../label";
import { cn } from "@ozwals/utils";

export type AttachmentMode = "file" | "url";

export type AttachmentValue = {
  mode: AttachmentMode;
  file: File | null;
  url: string;
};

export const emptyAttachment = (existingUrl?: string | null): AttachmentValue => ({
  mode: existingUrl ? "url" : "file",
  file: null,
  url: existingUrl ?? "",
});

/**
 * Standalone, plain `value`/`onChange` controlled component — no
 * `react-hook-form` dependency.
 */
export function AttachmentField({
  value,
  onChange,
  label,
  optional = true,
  accept = ".pdf,.jpg,.jpeg,.png",
}: {
  value: AttachmentValue;
  onChange: (next: AttachmentValue) => void;
  label: string;
  optional?: boolean;
  accept?: string;
}) {
  const setMode = (mode: AttachmentMode) => onChange({ ...value, mode });
  const setFile = (file: File | null) => onChange({ ...value, file });
  const setUrl = (url: string) => onChange({ ...value, url });

  return (
    <div className="space-y-2">
      <Label>
        {label}
        {optional && (
          <span className="ml-2 text-xs font-normal text-muted-foreground">(optional)</span>
        )}
      </Label>
      <div className="flex gap-1 rounded-[var(--radius-input)] border border-border p-1 text-sm">
        <button
          type="button"
          onClick={() => setMode("file")}
          className={cn(
            "flex-1 rounded-[var(--radius-sm)] px-3 py-1.5 transition-colors",
            value.mode === "file"
              ? "bg-surface-muted font-medium text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Upload file
        </button>
        <button
          type="button"
          onClick={() => setMode("url")}
          className={cn(
            "flex-1 rounded-[var(--radius-sm)] px-3 py-1.5 transition-colors",
            value.mode === "url"
              ? "bg-surface-muted font-medium text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Link (URL)
        </button>
      </div>
      {value.mode === "file" ? (
        <label className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-input)] border border-dashed border-border px-3 py-3 text-sm hover:bg-surface-muted">
          <Upload className="size-4 text-muted-foreground" />
          <span className="truncate">{value.file?.name || "Choose a file"}</span>
          <Input
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
      ) : (
        <Input
          type="url"
          placeholder="https://…"
          value={value.url}
          onChange={(e) => setUrl(e.target.value)}
        />
      )}
    </div>
  );
}
