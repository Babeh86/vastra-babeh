import type { ReactNode } from "react";
import { WarningCircle } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { H4, Text } from "@ozwals/ui";

export type ErrorStateProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
};

export function ErrorState({ title, description, action }: ErrorStateProps) {
  const { t } = useTranslation("common");

  return (
    <div
      data-state="error"
      className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center"
    >
      <div className="mb-4 grid size-11 place-items-center rounded-[var(--radius-button)] bg-danger/12 text-danger">
        <WarningCircle className="size-5" />
      </div>
      <H4 as="h3">{title ?? t("errorState.title")}</H4>
      <Text className="mt-2 max-w-md text-muted-foreground">
        {description ?? t("errorState.description")}
      </Text>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
