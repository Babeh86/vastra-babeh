import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Icon } from "@phosphor-icons/react";
import { Caption, H2, Text } from "../typography";
import { cn } from "@ozwals/utils";

const toneStyles = {
  neutral: {
    card: "border-border bg-surface",
    icon: "bg-secondary text-secondary-foreground",
  },
  info: {
    card: "border-info/20 bg-info/5",
    icon: "bg-info/14 text-info",
  },
  success: {
    card: "border-success/20 bg-success/5",
    icon: "bg-success/14 text-success",
  },
  warning: {
    card: "border-warning/25 bg-warning/5",
    icon: "bg-warning/18 text-warning-foreground",
  },
  danger: {
    card: "border-danger/20 bg-danger/5",
    icon: "bg-danger/14 text-danger",
  },
} as const;

export type StatCardTone = keyof typeof toneStyles;

export type StatCardProps = {
  label: string;
  /**
   * The figure. A string for a count or a statement; a node for an amount —
   * `<Money value={…} align="start" />` — so money keeps its one formatter.
   */
  value: ReactNode;
  description?: string;
  icon?: Icon;
  /**
   * Colour carries meaning only (PRINSIP §4): `danger` for something overdue,
   * `warning` for something about to be, `success` for a check that passed.
   * The label and description still say it in words.
   */
  tone?: StatCardTone;
  /**
   * `display` is the overview size — three or four figures that are the
   * reason the page exists. `default` sits inside a denser layout.
   */
  size?: "default" | "display";
  /**
   * Makes the card the door to the rows it counts. A KPI that cannot be
   * clicked is a number nobody can act on (PRINSIP §2), so an overview card
   * should almost always have one of `to` or `onClick`.
   */
  to?: string;
  /** For a card that filters the page it sits on, rather than leaving it. */
  onClick?: () => void;
  /** With `onClick`: the filter this card applies is the one in force. */
  pressed?: boolean;
  className?: string;
};

export function StatCard({
  label,
  value,
  description,
  icon: IconComponent,
  tone = "neutral",
  size = "default",
  to,
  onClick,
  pressed,
  className,
}: StatCardProps) {
  const styles = toneStyles[tone];
  const interactive = Boolean(to || onClick);
  const frame = cn(
    "block min-w-0 rounded-[var(--radius-card)] border p-4 text-left",
    styles.card,
    interactive &&
      "w-full cursor-pointer outline-none transition-colors duration-fast hover:border-border-strong hover:shadow-hairline focus-visible:ring-2 focus-visible:ring-ring",
    pressed && "border-primary ring-1 ring-primary",
    className,
  );

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Text as="div" className={cn("text-muted-foreground", size === "display" && "text-xs")}>
            {label}
          </Text>
          <H2
            as="div"
            className={cn(
              "mt-1.5 break-words",
              size === "display" && "mt-1 text-display tracking-tight",
            )}
          >
            {value}
          </H2>
        </div>
        {IconComponent ? (
          <div
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-[var(--radius-button)]",
              styles.icon,
            )}
          >
            <IconComponent className="size-4" />
          </div>
        ) : null}
      </div>
      {description ? <Caption className="mt-2.5 leading-4">{description}</Caption> : null}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={frame} data-component="stat-card">
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={pressed}
        className={frame}
        data-component="stat-card"
      >
        {body}
      </button>
    );
  }
  return (
    <div className={frame} data-component="stat-card">
      {body}
    </div>
  );
}
