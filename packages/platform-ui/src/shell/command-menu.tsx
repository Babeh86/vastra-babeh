import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MagnifyingGlass } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Caption,
  H5,
  Strong,
  Text,
} from "@ozwals/ui";
import { cn } from "@ozwals/utils";
import { useNavTranslate } from "./sidebar-parts";
import { useShellUi } from "./shell-context";

type FlatEntry = { key: string; label: string; path: string; icon?: string };

function flatten(groups: ReturnType<typeof useShellUi>["groups"]): FlatEntry[] {
  const out: FlatEntry[] = [];
  for (const group of groups) {
    for (const section of group.sections) {
      if (section.path)
        out.push({ key: section.id, label: section.label, path: section.path, icon: section.icon });
      for (const item of section.items ?? []) {
        if (item.path)
          out.push({
            key: `${section.id}/${item.id}`,
            label: item.label,
            path: item.path,
            icon: item.icon,
          });
      }
    }
  }
  return out;
}

/** Search-everything palette, opened from the header bar or `⌘F`. */
export function CommandMenu({ trigger = "bar" }: { trigger?: "bar" | "icon" }) {
  const { t } = useTranslation("common");
  const translate = useNavTranslate();
  const navigate = useNavigate();
  const { groups, renderIcon } = useShellUi();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Focused on open only — not `autoFocus`, which grabs focus the instant the
  // trigger renders rather than once the dialog actually opens.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Nav labels are i18n keys (e.g. `app:nav.customers`); translate once, then
  // search the words the reader actually sees — plus the path.
  const entries = useMemo(
    () => flatten(groups).map((entry) => ({ ...entry, label: translate(entry.label) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- translate follows `t`
    [groups, t],
  );
  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return entries;
    return entries.filter((entry) =>
      [entry.label, entry.path].some((value) => value.toLowerCase().includes(term)),
    );
  }, [entries, search]);

  function handleNavigate(path: string) {
    navigate(path);
    setOpen(false);
    setSearch("");
  }

  return (
    <>
      {trigger === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid size-10 place-items-center rounded-[var(--radius-button)] text-muted-foreground outline-none transition-colors hover:bg-interactive-hover hover:text-primary"
          aria-label={t("commandMenu.search")}
          title={t("commandMenu.search")}
        >
          <MagnifyingGlass size={17} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-8 w-full min-w-0 items-center gap-2 rounded-[var(--radius-input)] border border-border bg-surface px-2.5 text-left text-sm text-muted-foreground transition-colors hover:border-primary/30 hover:bg-interactive-hover hover:text-primary"
        >
          <MagnifyingGlass size={15} />
          <span className="min-w-0 flex-1 truncate">{t("commandMenu.search")}…</span>
          <kbd className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded border border-border bg-muted px-1 text-[10px] font-medium text-muted-foreground">
            <span>⌘</span>
            <span>F</span>
          </kbd>
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <div className="border-b border-border px-4 py-3">
            <DialogTitle className="sr-only">{t("commandMenu.dialogTitle")}</DialogTitle>
            <DialogDescription className="sr-only">{t("commandMenu.dialogDescription")}</DialogDescription>
            <div className="relative">
              <MagnifyingGlass
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                ref={inputRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("commandMenu.placeholder")}
                className="border-0 bg-transparent pl-9 shadow-none focus-visible:ring-0"
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {results.length > 0 ? (
              <div className="space-y-1">
                {results.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => handleNavigate(entry.path)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[var(--radius-button)] px-3 py-2 text-left transition-colors hover:bg-interactive-hover hover:text-primary",
                    )}
                  >
                    <span className="text-muted-foreground">{renderIcon(entry.icon)}</span>
                    <span className="min-w-0 flex-1">
                      <Strong as="span" className="block text-sm">
                        {entry.label}
                      </Strong>
                      <Caption as="span" className="block">
                        {entry.path}
                      </Caption>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-4 py-10 text-center">
                <H5 as="div">{t("commandMenu.noResultsTitle")}</H5>
                <Text className="mt-1 text-muted-foreground">{t("commandMenu.noResultsDescription")}</Text>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
