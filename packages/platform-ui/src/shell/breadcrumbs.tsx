import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@ozwals/utils";
import { useBreadcrumbs } from "./use-breadcrumbs";

export type { Crumb } from "./use-breadcrumbs";
export { useBreadcrumbs } from "./use-breadcrumbs";

/** Trail on the left of the top bar. */
export function Breadcrumbs() {
  const crumbs = useBreadcrumbs();
  const { t } = useTranslation();
  const translate = (text: string) => t(text, { defaultValue: text });

  return (
    <nav aria-label={translate("breadcrumbs.label")} className="flex items-center gap-2">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          const label = translate(crumb.label);
          return (
            <li key={crumb.label} className="flex items-center gap-1">
              {index > 0 ? (
                <span aria-hidden className="text-[10px] opacity-60">
                  ›
                </span>
              ) : null}
              {crumb.href && !isLast ? (
                <Link to={crumb.href} className="hover:text-primary">
                  {label}
                </Link>
              ) : (
                <span className={cn(isLast && "text-foreground")}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
