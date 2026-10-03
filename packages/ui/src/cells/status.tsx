import { StatusBadge } from "../display/status-badge";
import type { StatusTone } from "./status-tone";

export type { StatusTone };

/**
 * A status, in table density.
 *
 * Takes a label and a tone — never a status id. A product owns its own
 * statuses and supplies the mapping; the system only knows how to draw one.
 * That is what lets a quotation, a POS receipt and a work order share a badge
 * without the badge learning what any of them are.
 */
export type StatusDescriptor = {
  id: string;
  label: string;
  tone: StatusTone;
};

export function Status({ status }: { status: StatusDescriptor | undefined }) {
  if (!status) return <span className="text-muted-foreground">—</span>;

  return (
    <span data-cell="status" data-status={status.id}>
      <StatusBadge label={status.label} tone={status.tone} />
    </span>
  );
}
