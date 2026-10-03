import type { ReactNode } from "react";
import type { Icon } from "@phosphor-icons/react";
import { WarningCircle } from "@phosphor-icons/react";
import { H4, Text } from "../typography";
import { Skeleton } from "../skeleton";

/**
 * Minimal empty/error/loading placeholders used internally by the
 * data-containers components.
 *
 * Small internal helpers so table components don't hard-code raw markup.
 * Page-level equivalents (`EmptyState`, `ErrorState`, `LoadingState`) live in
 * `@ozwals/platform-ui`.
 */

export type TableEmptyStateProps = {
  title: string;
  description?: string;
  icon?: Icon;
  action?: ReactNode;
};

export function TableEmptyState({
  title,
  description,
  icon: IconComp,
  action,
}: TableEmptyStateProps) {
  return (
    <div
      data-state="empty"
      className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center"
    >
      {IconComp ? (
        <div className="mb-4 grid size-11 place-items-center rounded-[var(--radius-button)] bg-secondary text-secondary-foreground">
          <IconComp className="size-5" />
        </div>
      ) : null}
      <H4 as="h3">{title}</H4>
      {description ? (
        <Text className="mt-2 max-w-md text-muted-foreground">{description}</Text>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export type TableErrorStateProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
};

export function TableErrorState({
  title = "Something went wrong",
  description = "Try again, or come back later.",
  action,
}: TableErrorStateProps) {
  return (
    <div
      data-state="error"
      className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center"
    >
      <div className="mb-4 grid size-11 place-items-center rounded-[var(--radius-button)] bg-danger/12 text-danger">
        <WarningCircle className="size-5" />
      </div>
      <H4 as="h3">{title}</H4>
      <Text className="mt-2 max-w-md text-muted-foreground">{description}</Text>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export type TableLoadingStateProps = {
  variant?: "table" | "page" | "card" | "stats";
  rows?: number;
  columns?: number;
};

export function TableLoadingState({
  variant = "table",
  rows = 6,
  columns = 4,
}: TableLoadingStateProps) {
  if (variant === "page") {
    return (
      <div data-state="loading" className="min-h-56 space-y-5">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div data-state="loading" className="min-h-24 space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }

  if (variant === "stats") {
    return (
      <div data-state="loading" className="grid min-h-28 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-4"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="size-8 rounded-[var(--radius-button)]" />
            </div>
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div data-state="loading" className="min-h-56 space-y-2 p-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex gap-3"
          style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)` }}
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton key={colIndex} className="h-9" />
          ))}
        </div>
      ))}
    </div>
  );
}
