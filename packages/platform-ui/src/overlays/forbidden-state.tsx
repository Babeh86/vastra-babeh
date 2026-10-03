import { Link } from "react-router-dom";
import { Lock, PuzzlePiece } from "@phosphor-icons/react";
import { Button, H4, Text } from "@ozwals/ui";

/**
 * "You may not see this" — which is not "there is nothing here".
 *
 * Conflating the two makes a permissions problem look like a data problem for
 * as long as it takes someone to file a ticket, and the ticket says "the
 * invoices page is empty" when the answer is "you are not in Finance".
 *
 * It renders in place rather than redirecting. A link that quietly lands
 * somewhere else reads as a broken link, and the reader retries it.
 */

export type ForbiddenReason = "permission" | "moduleOff";

export function ForbiddenState({
  reason = "permission",
  title,
  description,
  backTo = "/dashboard",
  backLabel,
}: {
  reason?: ForbiddenReason;
  title: string;
  description: string;
  backTo?: string;
  backLabel?: string;
}) {
  const Icon = reason === "moduleOff" ? PuzzlePiece : Lock;

  return (
    <div
      className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center"
      data-state="forbidden"
    >
      <div className="mb-4 grid size-11 place-items-center rounded-[var(--radius-button)] bg-secondary text-secondary-foreground">
        <Icon className="size-5" />
      </div>
      <H4 as="h2">{title}</H4>
      <Text className="mt-2 max-w-md text-muted-foreground">{description}</Text>
      {backLabel ? (
        <Button asChild variant="outline" size="sm" className="mt-5">
          <Link to={backTo}>{backLabel}</Link>
        </Button>
      ) : null}
    </div>
  );
}
