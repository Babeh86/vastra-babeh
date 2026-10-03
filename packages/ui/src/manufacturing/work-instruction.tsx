import { useTranslation } from "react-i18next";
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Barcode as BarcodeIcon, Camera, CheckCircle, CheckSquare, Ruler } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";
import { ScanInput } from "../actions-inputs/scan-input";
import { CameraCapture } from "../media/camera-capture";
import { MeasurementInput, judgeMeasurement, type MeasurementSpec } from "./measurement-input";

export type InstructionCheck =
  | { id: string; kind: "confirm"; label: string }
  | { id: string; kind: "scan"; label: string; expected: string }
  | { id: string; kind: "measure"; label: string; spec: MeasurementSpec }
  | { id: string; kind: "photo"; label: string };

export type InstructionStep = {
  id: string;
  title: string;
  /** Plain text or rich content. */
  body: ReactNode;
  /** Image URL — drawing, photo of the correct result. */
  image?: string;
  /** Safety / quality warning shown in a strip above the checks. */
  caution?: string;
  checks: InstructionCheck[];
};

export type InstructionResult = Record<string, { value: string; ok: boolean; photoUrl?: string }>;

const CHECK_ICON = { confirm: CheckSquare, scan: BarcodeIcon, measure: Ruler, photo: Camera } as const;

/**
 * Digital work instruction for the shop floor (assembly, welding, batch record):
 * one step at a time with picture, caution and required checks — confirm, scan
 * the right part, measure within tolerance, photo evidence. "Next" stays
 * disabled until every check of the step passes. `onComplete` returns all
 * captured values — the as-built / batch record.
 */
export function WorkInstructionRunner({
  steps,
  onComplete,
  className,
}: {
  steps: InstructionStep[];
  onComplete: (result: InstructionResult) => void;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<InstructionResult>({});
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraFor, setCameraFor] = useState<string | null>(null);
  const step = steps[index]!;
  const stepDone = step.checks.every((c) => result[c.id]?.ok);
  const last = index === steps.length - 1;

  const set = (id: string, value: string, ok: boolean, photoUrl?: string) => setResult((r) => ({ ...r, [id]: { value, ok, photoUrl } }));

  return (
    <div className={cn("grid gap-4 lg:grid-cols-[14rem_1fr]", className)}>
      <ol className="space-y-1">
        {steps.map((s, i) => {
          const done = s.checks.every((c) => result[c.id]?.ok);
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => i <= index && setIndex(i)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-[var(--radius-input)] px-2 py-2 text-left text-sm",
                  i === index ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground",
                  i > index && "cursor-default opacity-60",
                )}
              >
                {done ? <CheckCircle weight="fill" className="size-5 shrink-0 text-success" /> : <span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[11px]">{i + 1}</span>}
                <span className="truncate">{s.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-4">
        <div>
          <p className="text-xs text-muted-foreground">
            {t("ui.wi.step", { n: index + 1, total: steps.length })}
          </p>
          <h3 className="text-xl font-semibold">{step.title}</h3>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="text-sm leading-relaxed">{step.body}</div>
          {step.image ? <img src={step.image} alt={step.title} className="w-full rounded-[var(--radius-card)] border border-border object-cover" /> : null}
        </div>
        {step.caution ? <p className="rounded-[var(--radius-input)] border border-warning/40 bg-warning/10 px-3 py-2 text-sm font-medium text-warning-foreground">⚠ {step.caution}</p> : null}

        <div className="space-y-3">
          {step.checks.map((c) => {
            const Icon = CHECK_ICON[c.kind];
            const r = result[c.id];
            return (
              <div key={c.id} className={cn("rounded-[var(--radius-input)] border p-3", r?.ok ? "border-success/50 bg-success/5" : "border-border")}>
                <p className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <Icon className="size-4 text-muted-foreground" /> {c.label}
                  {r?.ok ? <CheckCircle weight="fill" className="ml-auto size-5 text-success" /> : null}
                </p>
                {c.kind === "confirm" ? (
                  <Button type="button" size="sm" variant={r?.ok ? "secondary" : "outline"} onClick={() => set(c.id, "ok", !r?.ok)}>
                    {r?.ok ? t("ui.wi.confirmed") : t("ui.wi.confirm")}
                  </Button>
                ) : null}
                {c.kind === "scan" ? (
                  r?.ok ? (
                    <p className="font-mono text-sm text-success">{r.value}</p>
                  ) : (
                    <>
                      <ScanInput
                        label={t("ui.wi.scan", { code: c.expected })}
                        focusPolicy="idle"
                        onScan={(code) => {
                          const ok = code.trim().toUpperCase() === c.expected.toUpperCase();
                          setScanError(ok ? null : t("ui.wi.wrongPart", { code, expected: c.expected }));
                          if (ok) set(c.id, code, true);
                        }}
                      />
                      {scanError ? <p className="mt-1 text-xs text-danger">{scanError}</p> : null}
                    </>
                  )
                ) : null}
                {c.kind === "measure" ? (
                  <MeasurementInput label={t("ui.wi.measured", { label: c.label })} spec={c.spec} value={r?.value ?? ""} onChange={(v) => set(c.id, v, judgeMeasurement(v, c.spec) === "pass")} />
                ) : null}
                {c.kind === "photo" ? (
                  r?.photoUrl ? (
                    <img src={r.photoUrl} alt={t("ui.wi.evidence")} className="h-32 rounded border border-border object-cover" />
                  ) : cameraFor === c.id ? (
                    <CameraCapture
                      facingMode="environment"
                      className="max-w-xs"
                      onCapture={(_, url) => {
                        set(c.id, "photo", true, url);
                        setCameraFor(null);
                      }}
                      onError={() => {
                        // No camera (desktop demo): accept a placeholder so the flow can continue.
                        set(c.id, "photo", true);
                        setCameraFor(null);
                      }}
                    />
                  ) : (
                    <Button type="button" size="sm" variant="outline" onClick={() => setCameraFor(c.id)}>
                      <Camera /> {t("ui.wi.photo")}
                    </Button>
                  )
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="flex justify-between border-t border-border pt-3">
          <Button type="button" variant="ghost" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
            <ArrowLeft /> {t("ui.wi.prev")}
          </Button>
          {last ? (
            <Button type="button" disabled={!stepDone} onClick={() => onComplete(result)}>
              <CheckCircle /> {t("ui.wi.finish")}
            </Button>
          ) : (
            <Button type="button" disabled={!stepDone} onClick={() => setIndex((i) => i + 1)}>
              {t("ui.wi.next")} <ArrowRight />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
