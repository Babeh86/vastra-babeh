import { EMPTY, cn } from "@ozwals/utils";
import { Badge } from "../badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../tooltip";

/**
 * A short list of labels in a cell.
 *
 * A row cannot grow to fit ten tags, so the overflow is counted rather than
 * wrapped — and the count is reachable: `+3` opens the rest. Truncating the
 * list without saying how many were dropped is data loss.
 */
export function Tags({
  values,
  max = 2,
  className,
}: {
  values: string[];
  max?: number;
  className?: string;
}) {
  if (values.length === 0) return <span className="text-muted-foreground">{EMPTY}</span>;

  const shown = values.slice(0, max);
  const hidden = values.slice(max);

  return (
    <span className={cn("flex flex-wrap items-center gap-1", className)} data-cell="tags">
      {shown.map((value) => (
        <Badge key={value} variant="outline">
          {value}
        </Badge>
      ))}
      {hidden.length > 0 ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className="rounded-[var(--radius-sm)]">
                <Badge variant="neutral">+{hidden.length}</Badge>
              </button>
            </TooltipTrigger>
            <TooltipContent>{hidden.join(", ")}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
    </span>
  );
}
