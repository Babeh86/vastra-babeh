import { useId, useRef, useState } from "react";
import { Barcode } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { useScanFocus, type ScanFocusPolicy } from "./use-scan-focus";

/**
 * A barcode scanner is a keyboard (`C-ScanInput`).
 *
 * That single fact decides the whole component. A wedge scanner types the code
 * very fast and ends with `Enter`, so the requirement is not "read a barcode" —
 * it is **never lose focus**. On a packing bench nobody is holding a mouse; if
 * focus wanders to a button, the next scan goes nowhere and the operator finds
 * out three items later.
 *
 * So:
 *
 * - It takes focus on mount and **takes it back** whenever it loses it, unless
 *   something that deliberately owns focus is open — a dialog, or another
 *   field the person is typing in. A scanner field that pulls the caret out of
 *   the quantity box someone is correcting is not "never losing focus", it is
 *   a page nobody can edit. `focusPolicy` narrows it further for a scan field
 *   that shares its screen with a form.
 * - It distinguishes a **scan** from typing by speed. A human types a
 *   twelve-character code in seconds; a wedge does it in milliseconds. That
 *   difference is what lets the same field serve both without a mode switch.
 * - It never trims to a maximum length or validates a format here. A code the
 *   scanner read is a code the product has to reject with a reason, not one the
 *   input silently mangles.
 */

export type { ScanFocusPolicy };

export function ScanInput({
  onScan,
  /** Paused while a dialog owns focus — the one case refocusing is wrong. */
  paused = false,
  focusPolicy = "always",
  placeholder,
  label,
  hint,
  className,
}: {
  onScan: (code: string, source: "scan" | "typed") => void;
  paused?: boolean;
  focusPolicy?: ScanFocusPolicy;
  placeholder?: string;
  label: string;
  hint?: string;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const firstKeyAt = useRef<number | null>(null);
  const [value, setValue] = useState("");
  // Two scan fields on one page (a receipt's lines and its serials) must not
  // share an id — the label would point at whichever rendered first.
  const inputId = useId();

  // Focus is the feature. Anything that drifts away gets it handed back —
  // but never out of another field or a dialog (see `ownsFocus`).
  useScanFocus(ref, paused, focusPolicy);

  return (
    <div className={cn("space-y-1.5", className)} data-component="scan-input">
      <label htmlFor={inputId} className="block text-sm text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <Barcode className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-muted-foreground" />
        <input
          id={inputId}
          ref={ref}
          value={value}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          onChange={(event) => {
            firstKeyAt.current ??= performance.now();
            setValue(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            const code = value.trim();
            if (!code) return;
            // Under ~40ms for the whole code is not a person typing.
            const elapsed = performance.now() - (firstKeyAt.current ?? performance.now());
            onScan(code, elapsed < code.length * 40 ? "scan" : "typed");
            setValue("");
            firstKeyAt.current = null;
          }}
          className="h-[var(--control-h)] w-full rounded-[var(--radius-input)] border-2 border-border bg-surface pl-12 pr-4 font-mono text-lg outline-none focus-visible:border-primary"
        />
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
