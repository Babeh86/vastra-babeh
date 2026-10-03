import type { ReactNode } from "react";
import { Printer } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";
import { Text } from "../typography";

/**
 * A document on paper (`Y-05`, `L-12`).
 *
 * The rule that shapes this component is `L-12.2`: print output comes from a
 * **print stylesheet over the same components**, never a second
 * implementation. Two implementations of an invoice diverge, and the one that
 * diverges is the one that goes to the customer — so this is a frame around
 * the components a screen already uses, not a parallel renderer.
 *
 * What the frame adds is the four things a printed document must carry
 * (`L-12.4`) and a screen does not: the letterhead, the document number, the
 * page number as "N of M", and the timestamp it was printed. All four are
 * questions somebody holds the paper and asks — *whose is this, which one, is
 * there more, and is it current* — and none of them has an answer on screen
 * because the screen is the answer.
 *
 * The geometry is **declared, not inferred** (`L-12.1`). A receipt is not a
 * small A4; it is continuous stock with no page two, and guessing from the
 * content is how a delivery note ends up on a till roll.
 */

export type PrintGeometry = "a4-portrait" | "a4-landscape" | "receipt-80" | "label-100x150";

export function PrintSheet({
  geometry = "a4-portrait",
  /** Whose document this is. Printed at the top of every copy. */
  letterhead,
  /** The number a person will quote on the phone. */
  documentNumber,
  /** Already formatted by the page — the company timezone is the page's to know. */
  printedAt,
  /** Shown on screen only; the print stylesheet removes it. */
  onPrint,
  labels,
  children,
  className,
}: {
  geometry?: PrintGeometry;
  letterhead: ReactNode;
  documentNumber: string;
  printedAt: string;
  onPrint?: () => void;
  labels?: Partial<Record<PrintLabel, string>>;
  children: ReactNode;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };

  return (
    <div className={cn("space-y-3", className)}>
      {onPrint ? (
        <div className="flex items-center justify-end" data-print="hide">
          <Button size="sm" variant="outline" onClick={onPrint}>
            <Printer />
            {text.print}
          </Button>
        </div>
      ) : null}

      <div
        className="print-sheet mx-auto bg-surface p-8 text-foreground shadow-[var(--shadow-hairline)] print:shadow-none"
        data-geometry={geometry}
        data-component="print-sheet"
        data-print-root=""
        style={{ maxWidth: WIDTH[geometry] }}
      >
        <header className="mb-6 flex items-start justify-between gap-6 border-b border-border pb-4">
          <div className="min-w-0">{letterhead}</div>
          <div className="shrink-0 text-right">
            <Text className="font-mono text-sm font-semibold">{documentNumber}</Text>
            <Text className="text-xs text-muted-foreground">
              {text.printedAt.replace("{at}", printedAt)}
            </Text>
          </div>
        </header>

        {children}

        {/* Drawn in the document rather than in an `@page` margin box, because a
            margin box cannot also hold the number and the timestamp `L-12.4`
            requires — and two mechanisms for one line is how they drift. */}
        <footer className="print-running-foot mt-8 hidden border-t border-border pt-2 text-xs print:flex">
          <span className="font-mono">{documentNumber}</span>
          <span>
            {text.page} <span className="print-page-number" />
          </span>
        </footer>
      </div>
    </div>
  );
}

/** On screen only. Print takes the width from `@page`. */
const WIDTH: Record<PrintGeometry, string> = {
  "a4-portrait": "210mm",
  "a4-landscape": "297mm",
  "receipt-80": "80mm",
  "label-100x150": "100mm",
};

type PrintLabel = "page" | "print" | "printedAt";

const DEFAULT_LABELS: Record<PrintLabel, string> = {
  page: "Page",
  print: "Print",
  printedAt: "Printed {at}",
};
