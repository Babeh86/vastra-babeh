import { EMPTY, cn } from "@ozwals/utils";
import { FIGURE_TONE, type FigureTone } from "./figure-style";

/**
 * An identifier: a document number, an SKU, an account code, a batch or
 * serial.
 *
 * Monospace because these are read character by character rather than as
 * words — `SKU-100-001` and `SKU-100-007` differ in one glyph, and a
 * proportional font hides exactly that. And never truncated: half an
 * identifier is not a shorter identifier, it is a wrong one.
 */
export function Code({
  value,
  tone,
  block = false,
  className,
}: {
  value: string | null | undefined;
  /** `muted` when the code is the secondary identity under a name (PRINSIP §5). */
  tone?: FigureTone;
  /** On its own line — the code under a description in a cell. */
  block?: boolean;
  className?: string;
}) {
  if (!value) return <span className="text-muted-foreground">{EMPTY}</span>;

  return (
    <span
      className={cn(
        "whitespace-nowrap font-mono text-dense",
        block && "block",
        tone && FIGURE_TONE[tone],
        className,
      )}
      data-cell="code"
    >
      {value}
    </span>
  );
}
