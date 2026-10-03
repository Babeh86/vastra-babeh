import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@ozwals/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--radius-button)] font-medium leading-none outline-none transition-[background,color,border,box-shadow] duration-fast ease-standard focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-raised hover:bg-primary/90 active:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70",
        outline:
          "border border-border bg-surface text-foreground shadow-hairline hover:border-primary/30 hover:bg-interactive-hover hover:text-primary active:bg-interactive-hover-strong",
        ghost:
          "text-muted-foreground hover:bg-interactive-hover hover:text-primary active:bg-interactive-hover-strong",
        subtle:
          "bg-surface-muted text-foreground hover:bg-interactive-hover-strong hover:text-primary active:bg-secondary/80",
        destructive:
          "bg-danger text-danger-foreground shadow-raised hover:bg-danger/90 active:bg-danger/80",
        destructiveSubtle:
          "border border-danger/20 bg-danger/10 text-danger hover:border-danger/35 hover:bg-danger/15 active:bg-danger/20",
        /**
         * A quiet way onward that reads as text — "Open stock card", "See all
         * serials" under a section. No box, so it lines up with the text
         * above it instead of needing a negative margin to.
         */
        link: "text-primary underline-offset-4 hover:underline active:opacity-80",
      },
      size: {
        default: "h-[var(--control-h)] px-4 text-sm",
        sm: "h-[var(--control-h-sm)] px-3.5 text-sm",
        lg: "h-[var(--control-h)] px-4 text-sm",
        /**
         * A terminal's main action (P-07): at least the touch target
         * (`--hit-min`), pressed standing up, often with gloves.
         */
        touch: "h-[var(--hit-min)] px-5 text-base",
        icon: "size-[var(--control-h)]",
        iconSm: "size-[var(--control-h-sm)]",
        "icon-xs": "size-6",
      },
      /** Spans its container — a terminal's one action under a keypad. */
      fill: { true: "", false: "" },
    },
    compoundVariants: [
      { fill: true, class: "w-full" },
      // Written after the size so it wins: a link has no box to size.
      { variant: "link", class: "h-auto px-0 py-0.5" },
    ],
    defaultVariants: {
      variant: "default",
      size: "lg",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, fill, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, fill, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
