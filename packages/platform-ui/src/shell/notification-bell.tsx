import { Link } from "react-router-dom";
import { Bell, CaretRight } from "@phosphor-icons/react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@ozwals/ui";
import { cn } from "@ozwals/utils";

export type NotificationTone = "warning" | "danger" | "info";
export type NotificationEntry = {
  id: string;
  label: string;
  href: string;
  count: number;
  tone: NotificationTone;
};

const toneStyles: Record<NotificationTone, string> = {
  warning: "bg-warning/18 text-warning-foreground",
  danger: "bg-danger/14 text-danger",
  info: "bg-info/14 text-info",
};

/**
 * Everything waiting on the current user, in one place. A feature publishes
 * rows via `items`; this component only renders them — each row is a queue
 * with a count, not an event log.
 */
export function NotificationBell({ items }: { items: NotificationEntry[] }) {
  const pending = items.filter((item) => item.count > 0);
  const total = pending.reduce((sum, item) => sum + item.count, 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative shrink-0"
          aria-label={`Notifications (${total})`}
        >
          <Bell />
          {total > 0 ? (
            <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-white">
              {total > 99 ? "99+" : total}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-72">
        <div className="px-2 py-1.5">
          <p className="text-xs font-semibold text-foreground">Notifications</p>
          <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
            {total > 0 ? `${total} waiting on you` : "You're all caught up."}
          </p>
        </div>
        {pending.length > 0 ? <DropdownMenuSeparator /> : null}
        {pending.map((item) => (
          <DropdownMenuItem key={item.id} asChild>
            <Link to={item.href} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid min-w-6 shrink-0 place-items-center rounded px-1 text-xs font-semibold",
                  toneStyles[item.tone],
                )}
              >
                {item.count}
              </span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <CaretRight className="size-3.5 shrink-0 text-muted-foreground" />
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
