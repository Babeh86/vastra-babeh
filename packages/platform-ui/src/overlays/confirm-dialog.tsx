import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Button,
  H3,
  Text,
} from "@ozwals/ui";

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  isPending?: boolean;
  onConfirm: () => void;
};

/**
 * A yes/no gate for a single, named consequence — deleting a record, leaving
 * with unsaved changes, anything the reader should not be able to trigger by
 * accident. Built directly on `@ozwals/ui`'s `Dialog` primitive.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "default",
  isPending = false,
  onConfirm,
}: ConfirmDialogProps) {
  const { t } = useTranslation("common");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="px-5 pb-5 pt-5 pr-14">
          <H3 as={DialogTitle}>{title}</H3>
          <Text as={DialogDescription} className="mt-2 text-muted-foreground">
            {description}
          </Text>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {cancelLabel ?? t("confirmDialog.cancel")}
            </Button>
            <Button
              variant={tone === "danger" ? "destructive" : "default"}
              size="lg"
              onClick={onConfirm}
              disabled={isPending}
            >
              {isPending ? t("confirmDialog.working") : confirmLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
