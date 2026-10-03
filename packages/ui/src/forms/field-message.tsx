import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@ozwals/utils";

/**
 * Error/help line under a field. A string message is treated as an i18n key
 * (e.g. a zod schema's `"customers:errors.required"`); anything that is not
 * a known key — a server's already-localised 422 message — renders unchanged.
 */
export function FieldMessage({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation("common");
  if (!children) {
    return null;
  }
  const content = typeof children === "string" ? t(children, { defaultValue: children }) : children;

  return <p className={cn("mt-1.5 text-xs leading-5 text-danger", className)}>{content}</p>;
}
