import { useMemo, useState, type ReactNode } from "react";
import { Check, CaretLeft, CaretRight, Warning } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { BulkResult, type BulkOutcome } from "./bulk-action-bar";
import { Button } from "../button";
import { Text, Caption } from "../typography";

/**
 * A spreadsheet, becoming records (`C-ImportWizard`).
 *
 * An import has one job that matters and it is not parsing: it is **telling the
 * reader what will happen before it happens**. Every bad import in the world is
 * the same story — a file went in, something came out, and nobody could say
 * which rows changed or why.
 *
 * So the wizard's three steps are the three questions, in the order they can
 * be answered:
 *
 * 1. **The file** — with its rows counted, so "I uploaded the wrong export" is
 *    caught here rather than after 400 records move.
 * 2. **The mapping** — their column names to ours, guessed and then confirmed.
 *    A guess that is silently accepted is how a "Qty" column lands in "Unit
 *    price".
 * 3. **The preview** — per row, valid or not, **with the reason**, before
 *    anything is written. It is `BulkResult`'s shape deliberately: what an
 *    import promises beforehand and what a bulk action reports afterwards are
 *    the same list, and using one component for both means they cannot drift.
 *
 * Nothing is written until the last step is confirmed, and a row that fails
 * validation is skipped rather than blocking the ones that pass — an import
 * that refuses everything because of row 380 is an import nobody finishes.
 *
 * The multi-step wizard frame is inlined below as a small local component —
 * this file is its only consumer in this package.
 */

type WizardStep = {
  id: string;
  label: string;
  /** One line under the heading: what this step is for. */
  hint?: string;
  /**
   * What is wrong with this step right now. An empty array means it is
   * complete and the reader may move on.
   */
  issues?: string[];
  content: ReactNode;
};

function Wizard({
  steps,
  activeId,
  onStepChange,
  onFinish,
  finishLabel,
  onCancel,
}: {
  steps: WizardStep[];
  activeId: string;
  onStepChange: (id: string) => void;
  onFinish: () => void;
  finishLabel: string;
  onCancel?: () => void;
}) {
  const index = Math.max(
    0,
    steps.findIndex((step) => step.id === activeId),
  );
  const active = steps[index];

  const issuesOf = (step: WizardStep) => step.issues ?? [];
  const clean = (step: WizardStep) => issuesOf(step).length === 0;

  const firstBroken = steps.findIndex((step) => !clean(step));
  const reachable = firstBroken === -1 ? steps.length - 1 : firstBroken;
  const allClean = firstBroken === -1;

  return (
    <div className="space-y-4" data-component="wizard">
      <ol className="flex flex-wrap gap-1" aria-label="Steps">
        {steps.map((step, at) => {
          const done = at < index && clean(step);
          const current = at === index;
          const locked = at > reachable;
          return (
            <li key={step.id} className="flex items-center">
              <button
                type="button"
                disabled={locked}
                aria-current={current ? "step" : undefined}
                onClick={() => onStepChange(step.id)}
                className={cn(
                  "flex items-center gap-2 rounded-[var(--radius-button)] px-3 py-2 text-sm transition-colors",
                  current && "bg-primary/10 font-medium text-foreground",
                  !current && !locked && "text-muted-foreground hover:bg-interactive-hover",
                  locked && "cursor-not-allowed text-muted-foreground/50",
                )}
              >
                <span
                  className={cn(
                    "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-mini",
                    done && "bg-success text-success-foreground",
                    current && "bg-primary text-primary-foreground",
                    !done && !current && "border border-border",
                  )}
                >
                  {done ? <Check weight="bold" className="size-3" /> : at + 1}
                </span>
                {step.label}
              </button>
              {at < steps.length - 1 ? (
                <CaretRight className="size-3 shrink-0 text-muted-foreground/50" aria-hidden />
              ) : null}
            </li>
          );
        })}
      </ol>

      <section
        aria-labelledby={`wizard-${active.id}`}
        className="rounded-[var(--radius-card)] border border-border bg-surface p-5"
      >
        <Caption as="h2" id={`wizard-${active.id}`} className="block text-muted-foreground">
          {`Step ${index + 1} of ${steps.length}`}
        </Caption>
        <Text className="mt-1 text-base font-semibold">{active.label}</Text>
        {active.hint ? (
          <Text className="mt-0.5 text-sm text-muted-foreground">{active.hint}</Text>
        ) : null}

        <div className="mt-4">{active.content}</div>

        {issuesOf(active).length > 0 ? (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius-card)] border border-danger/25 bg-danger/10 px-3 py-2"
          >
            <div className="flex items-center gap-2 text-danger-on-tint">
              <Warning weight="fill" className="size-4 shrink-0" />
              <Text className="font-medium">Finish this step first</Text>
            </div>
            <ul className="mt-1.5 space-y-0.5">
              {issuesOf(active).map((issue) => (
                <li key={issue} className="text-sm text-danger-on-tint">
                  {issue}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {onCancel ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={index === 0}
            onClick={() => onStepChange(steps[index - 1].id)}
          >
            <CaretLeft />
            Back
          </Button>

          {index < steps.length - 1 ? (
            <Button
              type="button"
              size="sm"
              disabled={!clean(active)}
              onClick={() => onStepChange(steps[index + 1].id)}
            >
              Next
              <CaretRight />
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={!allClean} onClick={onFinish}>
              {finishLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export type ImportField = { id: string; label: string; required?: boolean };

export function ImportWizard<Row extends Record<string, string>>({
  /** The reader's columns, as they came out of their file. */
  sourceColumns,
  /** Our fields, which the source has to be mapped onto. */
  fields,
  rows,
  validate,
  onCommit,
  onCancel,
  labels,
  className,
}: {
  sourceColumns: string[];
  fields: ImportField[];
  rows: Row[];
  /** What is wrong with a row, in the reader's words. Empty means it will import. */
  validate: (row: Row, mapping: Record<string, string>) => string | undefined;
  onCommit: (rows: Row[], mapping: Record<string, string>) => void;
  onCancel?: () => void;
  labels?: Partial<Record<ImportLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [step, setStep] = useState("file");

  // Guess by name, then let the reader correct it. A guess silently accepted
  // is how "Qty" lands in "Unit price".
  const [mapping, setMapping] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      fields.map((field) => [
        field.id,
        sourceColumns.find(
          (column) => column.toLowerCase().replace(/[^a-z]/g, "") === field.id.toLowerCase(),
        ) ?? "",
      ]),
    ),
  );

  const outcomes: BulkOutcome[] = useMemo(
    () =>
      rows.map((row, index) => {
        const problem = validate(row, mapping);
        return problem
          ? {
              label: text.rowLabel.replace("{n}", String(index + 2)),
              status: "skipped",
              reason: problem,
            }
          : { label: text.rowLabel.replace("{n}", String(index + 2)), status: "done" };
      }),
    [rows, mapping, validate, text.rowLabel],
  );

  const willImport = outcomes.filter((outcome) => outcome.status === "done").length;

  const steps: WizardStep[] = [
    {
      id: "file",
      label: text.stepFile,
      hint: text.stepFileHint.replace("{count}", String(rows.length)),
      issues: rows.length === 0 ? [text.noRows] : [],
      content: (
        <div className="rounded-[var(--radius-card)] border border-dashed border-border p-6 text-center">
          <Text className="text-sm font-medium">
            {text.fileSummary
              .replace("{rows}", String(rows.length))
              .replace("{cols}", String(sourceColumns.length))}
          </Text>
          <Caption as="p" className="mt-1 block text-muted-foreground">
            {sourceColumns.join(" · ")}
          </Caption>
        </div>
      ),
    },
    {
      id: "map",
      label: text.stepMap,
      hint: text.stepMapHint,
      issues: fields
        .filter((field) => field.required && !mapping[field.id])
        .map((field) => text.unmapped.replace("{field}", field.label)),
      content: (
        <div className="space-y-2">
          {fields.map((field) => (
            <div key={field.id} className="grid grid-cols-2 items-center gap-3">
              <label htmlFor={`map-${field.id}`} className="text-sm">
                {field.label}
                {field.required ? <span className="text-danger-on-tint"> *</span> : null}
              </label>
              <select
                id={`map-${field.id}`}
                value={mapping[field.id] ?? ""}
                onChange={(event) =>
                  setMapping((current) => ({ ...current, [field.id]: event.target.value }))
                }
                className={cn(
                  "h-[var(--control-h)] rounded-[var(--radius-input)] border bg-surface px-2 text-sm outline-none focus-visible:border-primary",
                  field.required && !mapping[field.id] ? "border-danger" : "border-border",
                )}
              >
                <option value="">{text.notMapped}</option>
                {sourceColumns.map((column) => (
                  <option key={column} value={column}>
                    {column}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: "preview",
      label: text.stepPreview,
      hint: text.stepPreviewHint,
      issues: [],
      content: (
        <div className="space-y-3">
          <Text className="text-sm">
            {text.willImport
              .replace("{good}", String(willImport))
              .replace("{total}", String(rows.length))}
          </Text>
          {/* The same component a bulk action reports with. What an import
              promises beforehand and what it reports afterwards are the same
              list, and one component means they cannot drift. */}
          <BulkResult outcomes={outcomes} />
        </div>
      ),
    },
  ];

  return (
    <div className={className} data-component="import-wizard">
      <Wizard
        steps={steps}
        activeId={step}
        onStepChange={setStep}
        onFinish={() =>
          onCommit(
            rows.filter((row) => !validate(row, mapping)),
            mapping,
          )
        }
        finishLabel={text.finish.replace("{count}", String(willImport))}
        onCancel={onCancel}
      />
    </div>
  );
}

type ImportLabel =
  | "fileSummary"
  | "finish"
  | "noRows"
  | "notMapped"
  | "rowLabel"
  | "stepFile"
  | "stepFileHint"
  | "stepMap"
  | "stepMapHint"
  | "stepPreview"
  | "stepPreviewHint"
  | "unmapped"
  | "willImport";

const DEFAULT_LABELS: Record<ImportLabel, string> = {
  fileSummary: "{rows} rows, {cols} columns",
  finish: "Import {count} rows",
  noRows: "That file has no rows in it.",
  notMapped: "— not mapped —",
  rowLabel: "Row {n}",
  stepFile: "File",
  stepFileHint:
    "{count} rows read. Check the count before going on — a wrong export is cheapest to catch here.",
  stepMap: "Columns",
  stepMapHint: "Their names to ours. Guessed where the names matched; confirm the rest.",
  stepPreview: "Preview",
  stepPreviewHint: "What will happen, per row, before anything is written.",
  unmapped: "{field} has no column mapped to it.",
  willImport:
    "{good} of {total} rows will import. The rest are skipped with a reason, so one bad row does not stop the others.",
};
