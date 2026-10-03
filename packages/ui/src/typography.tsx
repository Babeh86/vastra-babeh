import type { ElementType, HTMLAttributes, LabelHTMLAttributes, ReactNode } from "react";
import { cn } from "@ozwals/utils";

export type TypographyVariant = "h1" | "h2" | "h3" | "h4" | "h5" | "body" | "caption" | "strong";

/**
 * What the words mean, not what colour they are (PRINSIP §4): `muted` is
 * supporting text, `danger` / `warning` / `success` a state — always said in
 * words as well. `default` restores the foreground on a variant that is
 * muted by default (`Caption`).
 */
export type TypographyTone = "default" | "muted" | "danger" | "warning" | "success";

/**
 * The step on the type scale. Headings carry their own; this is for body text
 * that has to sit a step up or down — a secondary line (`xs`), a period
 * written as the report's title line (`xl`).
 */
export type TypographySize = "xs" | "sm" | "base" | "lg" | "xl";

export type TypographyProps = HTMLAttributes<HTMLElement> &
  Pick<LabelHTMLAttributes<HTMLLabelElement>, "htmlFor"> & {
    as?: ElementType;
    variant: TypographyVariant;
    tone?: TypographyTone;
    size?: TypographySize;
    weight?: "normal" | "medium" | "semibold";
    /**
     * `1` truncates to one line without breaking a word mid-glyph; `2`
     * clamps to two — a description in a table row.
     */
    lines?: 1 | 2;
    children: ReactNode;
  };

const TONE_CLASS: Record<TypographyTone, string> = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  danger: "text-danger-on-tint",
  warning: "text-warning-on-tint",
  success: "text-success-on-tint",
};

const SIZE_CLASS: Record<TypographySize, string> = {
  xs: "text-xs leading-5",
  sm: "text-sm",
  base: "text-base",
  lg: "text-lg leading-snug",
  xl: "text-xl leading-tight",
};

const WEIGHT_CLASS = {
  normal: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
} as const;

const typographyVariants: Record<TypographyVariant, string> = {
  h1: "font-heading text-2xl font-semibold leading-tight tracking-normal text-foreground",
  h2: "font-heading text-xl font-semibold leading-tight tracking-normal text-foreground",
  h3: "font-heading text-lg font-semibold leading-snug tracking-normal text-foreground",
  h4: "font-heading text-base font-semibold leading-snug tracking-normal text-foreground",
  h5: "font-heading text-sm font-semibold leading-5 tracking-normal text-foreground",
  body: "text-sm leading-6 text-foreground",
  caption: "text-xs leading-5 text-muted-foreground",
  strong: "font-semibold text-foreground",
};

const defaultElementByVariant: Record<TypographyVariant, ElementType> = {
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h5",
  body: "p",
  caption: "p",
  strong: "strong",
};

export function Typography({
  as,
  variant,
  tone,
  size,
  weight,
  lines,
  className,
  children,
  ...props
}: TypographyProps) {
  const Component = as ?? defaultElementByVariant[variant];

  return (
    <Component
      className={cn(
        typographyVariants[variant],
        size && SIZE_CLASS[size],
        tone && TONE_CLASS[tone],
        weight && WEIGHT_CLASS[weight],
        lines === 1 && "truncate-safe",
        lines === 2 && "line-clamp-2",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

type SemanticTypographyProps = Omit<TypographyProps, "variant">;

export function H1(props: SemanticTypographyProps) {
  return <Typography variant="h1" {...props} />;
}

export function H2(props: SemanticTypographyProps) {
  return <Typography variant="h2" {...props} />;
}

export function H3(props: SemanticTypographyProps) {
  return <Typography variant="h3" {...props} />;
}

export function H4(props: SemanticTypographyProps) {
  return <Typography variant="h4" {...props} />;
}

export function H5(props: SemanticTypographyProps) {
  return <Typography variant="h5" {...props} />;
}

export function Text(props: SemanticTypographyProps) {
  return <Typography variant="body" {...props} />;
}

export function Caption(props: SemanticTypographyProps) {
  return <Typography variant="caption" {...props} />;
}

export function Strong(props: SemanticTypographyProps) {
  return <Typography variant="strong" {...props} />;
}
