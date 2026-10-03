import { useId, type ReactNode } from "react";
import { Trash } from "@phosphor-icons/react";
import { Button } from "@ozwals/ui";
import { DetailModal } from "./detail-modal";

export type FormModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  submitLabel: string;
  onSubmit: () => void;
  isSubmitting?: boolean;
  /**
   * Menahan tombol simpan selain karena sedang menyimpan — biasanya karena
   * formulirnya belum sah. Dipisah dari `isSubmitting` supaya labelnya tidak
   * berubah menjadi "Saving…" pada formulir yang justru belum dikirim.
   */
  submitDisabled?: boolean;
  /** Shown as a destructive button on the left of the footer, edit mode only. */
  onDelete?: () => void;
  size?: "sm" | "md" | "lg" | "xl";
  children: ReactNode;
};

/**
 * Record form in a centered modal. The submit button lives in the fixed footer
 * and reaches the form through `form={id}`, so a long form scrolls without ever
 * pushing Save out of reach.
 *
 * Built on `DetailModal`, which is itself built on `@ozwals/ui`'s `Dialog`
 * primitive. `packages/ui` cannot depend on `packages/platform-ui` (a
 * one-way boundary), so its own simpler modal usages —
 * `config-table-editor.tsx` and `table-settings.tsx` in
 * `packages/ui/src/data-containers/` — intentionally stay on the raw
 * `Dialog` primitive rather than this component.
 */
export function FormModal({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  onSubmit,
  isSubmitting = false,
  submitDisabled = false,
  onDelete,
  size = "lg",
  children,
}: FormModalProps) {
  const formId = `form-${useId().replace(/:/g, "")}`;

  return (
    <DetailModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size={size}
      footer={
        <>
          {onDelete ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-danger/40 text-danger hover:bg-danger/10 sm:mr-auto"
              onClick={onDelete}
              disabled={isSubmitting}
            >
              <Trash />
              Delete
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" disabled={isSubmitting || submitDisabled}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        {children}
      </form>
    </DetailModal>
  );
}

/** Two-column field grid; a field spanning both gets `className="sm:col-span-2"`. */
export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

export function FormSpan({ children }: { children: ReactNode }) {
  return <div className="sm:col-span-2">{children}</div>;
}
