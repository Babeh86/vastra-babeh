import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@ozwals/utils";

const badgeVariants = cva(
  "inline-flex w-fit items-center rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-medium leading-5",
  {
    variants: {
      variant: {
        default: "bg-secondary text-secondary-foreground",
        outline: "border border-border bg-surface text-foreground",
        success: "bg-success/14 text-success-on-tint",
        warning: "bg-warning/18 text-warning-on-tint",
        danger: "bg-danger/14 text-danger-on-tint",
        info: "bg-info/14 text-info-on-tint",
        neutral: "bg-muted text-muted-foreground",
      },
      size: {
        default: "",
        /** A tag beside a navigation label ("Dev", "New") — one line, micro type. */
        compact: "shrink-0 px-1.5 py-0 text-micro leading-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, size, className }))} {...props} />;
}

export { badgeVariants };
