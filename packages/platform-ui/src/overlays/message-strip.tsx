import type { ReactNode } from "react";
import { CheckCircle, Info, Warning, WarningCircle, X } from "@phosphor-icons/react";
import { Button, Text } from "@ozwals/ui";
import { cn } from "@ozwals/utils";

/**
 * A condition that affects the whole block, and stays until the condition does.
 *
 * The surface people reach for instead is a toast, because a toast is one line
 * of code. But a toast vanishes — from a second monitor first — and takes with
 * it the one sentence explaining why the button is disabled. If the reader may
 * still need it in five seconds, it is a strip.
 */

export type MessageTone = "info" | "success" | "warning" | "danger";

const TONE_STYLE: Record<MessageTone, string> = {
  info: "border-info/25 bg-info/10 text-info-on-tint",
  success: "border-success/25 bg-success/10 text-success-on-tint",
  warning: "border-warning/30 bg-warning/12 text-warning-on-tint",
  danger: "border-danger/25 bg-danger/10 text-danger-on-tint",
};

const TONE_ICON: Record<MessageTone, typeof Info> = {
  info: Info,
  success: CheckCircle,
  warning: Warning,
  danger: WarningCircle,
};

export function MessageStrip({
  tone = "info",
  title,
  children,
  action,
  onDismiss,
  dismissLabel,
  className,
}: {
  tone?: MessageTone;
  title?: string;
  children: ReactNode;
  /** The way out of the condition, when there is one. */
  action?: ReactNode;
  /** Only for a strip the reader may safely ignore — never for a blocker. */
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}) {
  const Icon = TONE_ICON[tone];

  return (
    <div
      // `status` rather than `alert`: an alert interrupts a screen reader
      // mid-sentence, which is right for a failure and rude for a notice.
      role={tone === "danger" ? "alert" : "status"}
      data-tone={tone}
      className={cn(
        "flex items-start gap-2.5 rounded-[var(--radius-card)] border px-3 py-2.5",
        TONE_STYLE[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" weight="fill" />
      <div className="min-w-0 flex-1">
        {title ? <Text className="font-medium">{title}</Text> : null}
        <Text className="text-sm">{children}</Text>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
      {onDismiss ? (
        <Button
          aria-label={dismissLabel ?? "Dismiss"}
          variant="ghost"
          size="icon-xs"
          onClick={onDismiss}
          className="-mr-1 shrink-0"
        >
          <X />
        </Button>
      ) : null}
    </div>
  );
}
