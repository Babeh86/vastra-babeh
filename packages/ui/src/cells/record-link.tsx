import { EMPTY, cn } from "@ozwals/utils";
import type { StatusTone } from "./status-tone";

/**
 * An identifier that goes somewhere.
 *
 * The status dot is the reason this is not just a linked `Code`. A chain of
 * documents is read by glancing down a column of numbers, and the one thing
 * the reader wants from each is "is this one done" — a badge per row would be
 * louder than the numbers themselves, and a dot answers it without competing.
 *
 * A record the reader may not open is **not** rendered as a live link. A link
 * that refuses is worse than a plain label.
 *
 * `to`, when given, renders a plain `<a href>` rather than a router `<Link>` —
 * `packages/ui` has no router dependency, so consumers that use a client-side
 * router should intercept plain anchor clicks the way most routers already do.
 */
const DOT_TONE: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-muted-foreground/40",
};

export function RecordLink({
  value,
  to,
  tone,
  toneLabel,
  className,
}: {
  value: string | null | undefined;
  /** Omit to render a plain identifier — for a record the reader cannot open. */
  to?: string;
  tone?: StatusTone;
  /** What the dot means, for anyone who cannot see it. */
  toneLabel?: string;
  className?: string;
}) {
  if (!value) return <span className="text-muted-foreground">{EMPTY}</span>;

  const body = (
    <>
      {tone ? (
        <span
          className={cn("size-1.5 shrink-0 rounded-full", DOT_TONE[tone])}
          role="img"
          aria-label={toneLabel}
        />
      ) : null}
      <span className="whitespace-nowrap font-mono text-dense">{value}</span>
    </>
  );

  if (!to) {
    return (
      <span className={cn("inline-flex items-center gap-1.5", className)} data-cell="record-link">
        {body}
      </span>
    );
  }

  return (
    <a
      href={to}
      className={cn("inline-flex items-center gap-1.5 text-primary hover:underline", className)}
      data-cell="record-link"
    >
      {body}
    </a>
  );
}
