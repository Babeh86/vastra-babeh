import { EMPTY, cn } from "@ozwals/utils";
import { Avatar, AvatarFallback, AvatarImage } from "../avatar";

/**
 * A person in a row.
 *
 * The avatar is decoration and is marked as such: the name is already there,
 * so announcing the initials again is noise for a screen reader.
 */
export function UserCell({
  name,
  role,
  imageUrl,
  className,
}: {
  name: string | null | undefined;
  role?: string;
  imageUrl?: string;
  className?: string;
}) {
  if (!name) return <span className="text-muted-foreground">{EMPTY}</span>;

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)} data-cell="user">
      <Avatar className="size-6 shrink-0" aria-hidden>
        {imageUrl ? <AvatarImage src={imageUrl} alt="" /> : null}
        <AvatarFallback className="text-micro">{initials}</AvatarFallback>
      </Avatar>
      <span className="min-w-0">
        <span className="block truncate-safe">{name}</span>
        {role ? (
          <span className="block truncate-safe text-mini text-muted-foreground">{role}</span>
        ) : null}
      </span>
    </span>
  );
}
