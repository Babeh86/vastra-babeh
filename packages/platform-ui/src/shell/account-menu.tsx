import { SignOut, GearSix, Translate, Check, CaretUpDown } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@ozwals/ui";
import { cn } from "@ozwals/utils";
import { useShellUi } from "./shell-context";

export interface AccountMenuUser {
  name: string;
  email: string;
}

/** One entry in the language switcher — host-agnostic, no i18n library import. */
export interface AccountMenuLanguage {
  code: string;
  /** The language's own name in its own script, e.g. "日本語". */
  label: string;
}

function userInitials(name?: string, email?: string) {
  const source = name?.trim() || email || "";
  if (!source) return "?";
  const words = source.split(/\s+/).filter(Boolean);
  return words.length >= 2
    ? (words[0][0] + words[1][0]).toUpperCase()
    : source.slice(0, 2).toUpperCase();
}

/**
 * Who is signed in, and the way out.
 *
 * This monorepo has no app-level preferences/auth stores to read from yet, so
 * the user and the sign-out action arrive as plain props — the caller (the
 * app shell) is expected to wire them to whatever auth context it has, real
 * or mock (see `@ozwals/auth`'s `useAuth`).
 */
export function AccountMenu({
  user,
  onLogout,
  isLoggingOut = false,
  onOpenPreferences,
  onOpenCustomization,
  languages,
  activeLanguage,
  onChangeLanguage,
  variant = "avatar",
}: {
  user: AccountMenuUser | null;
  /**
   * How the trigger is drawn: `avatar` in the header, `row` (avatar, name,
   * email) at the foot of the labeled sidebar, `compact` (avatar alone,
   * centred) at the foot of the rail. The menu behind it is the same.
   */
  variant?: "avatar" | "row" | "compact";
  onLogout: () => void;
  isLoggingOut?: boolean;
  onOpenPreferences?: () => void;
  onOpenCustomization?: () => void;
  /**
   * The language picker. Omit to hide it entirely — a host with no i18n
   * runtime wired up yet renders the menu exactly as before.
   */
  languages?: AccountMenuLanguage[];
  activeLanguage?: string;
  onChangeLanguage?: (code: string) => void;
}) {
  const { setCustomizationOpen } = useShellUi();
  const { t } = useTranslation("common");
  const avatar = (
    <Avatar className="size-8 shrink-0">
      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
        {userInitials(user?.name, user?.email)}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {variant === "avatar" ? (
          <button
            type="button"
            className="shrink-0 rounded-full outline-none transition-opacity hover:opacity-85"
            aria-label={t("accountMenu.open")}
          >
            {avatar}
          </button>
        ) : (
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2 rounded-[var(--radius-button)] p-1.5 text-left outline-none transition-colors hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring/50",
              variant === "compact" && "justify-center",
            )}
            aria-label={t("accountMenu.open")}
          >
            {avatar}
            {variant === "row" ? (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {user?.name ?? t("accountMenu.notSignedIn")}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {user?.email ?? ""}
                  </span>
                </span>
                <CaretUpDown size={14} className="shrink-0 text-muted-foreground" aria-hidden />
              </>
            ) : null}
          </button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={variant === "avatar" ? "bottom" : variant === "row" ? "top" : "right"}
        align="end"
        sideOffset={8}
        className="w-64"
      >
        <div className="flex items-center gap-2.5 px-2 py-2">
          <Avatar className="size-9 shrink-0">
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
              {userInitials(user?.name, user?.email)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">
              {user?.name ?? t("accountMenu.notSignedIn")}
            </div>
            <div className="truncate text-xs text-muted-foreground">{user?.email ?? ""}</div>
          </div>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={() =>
            onOpenCustomization ? onOpenCustomization() : setCustomizationOpen(true)
          }
        >
          <GearSix size={14} />
          {t("accountMenu.customizeAppearance")}
        </DropdownMenuItem>
        {onOpenPreferences ? (
          <DropdownMenuItem onSelect={onOpenPreferences}>
            <GearSix size={14} />
            {t("accountMenu.preferences")}
          </DropdownMenuItem>
        ) : null}

        {languages && languages.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
              <Translate size={14} />
              {t("accountMenu.language")}
            </DropdownMenuLabel>
            {languages.map((language) => (
              <DropdownMenuItem
                key={language.code}
                onSelect={() => onChangeLanguage?.(language.code)}
              >
                <span className="w-4">
                  {language.code === activeLanguage ? <Check size={14} /> : null}
                </span>
                {language.label}
              </DropdownMenuItem>
            ))}
          </>
        ) : null}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onSelect={onLogout}
          disabled={isLoggingOut}
        >
          <SignOut size={14} />
          {isLoggingOut ? t("accountMenu.signingOut") : t("accountMenu.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
