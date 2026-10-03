import { useTranslation } from "react-i18next";
import { useState } from "react";
import { CaretDown, CaretUp, Plus, Star, Trash } from "@phosphor-icons/react";
import i18next from "i18next";
import { cn } from "@ozwals/utils";
import { Button } from "../button";
import { Input } from "../input";
import { Label } from "../label";
import { Select } from "../select";
import { Switch } from "../switch";
import { Textarea } from "../textarea";

export type BuilderFieldType = "short_text" | "long_text" | "number" | "date" | "single_select" | "multi_select" | "yes_no" | "rating";

export type BuilderField = {
  id: string;
  type: BuilderFieldType;
  label: string;
  helpText?: string;
  required: boolean;
  /** For `single_select` / `multi_select`. */
  options: string[];
  /** For `rating`: 1..max. */
  max?: number;
};

/** Field types in menu order; labels are `common:ui.formBuilder.types.<type>`. */
export const BUILDER_FIELD_TYPES: BuilderFieldType[] = ["short_text", "long_text", "number", "date", "single_select", "multi_select", "yes_no", "rating"];

const defaultOptions = () => [1, 2].map((n) => i18next.t("common:ui.formBuilder.option", { n }));

const isChoice = (t: BuilderFieldType) => t === "single_select" || t === "multi_select";

let seq = 0;
export function newBuilderField(type: BuilderFieldType = "short_text"): BuilderField {
  seq += 1;
  return {
    id: `f-${Date.now().toString(36)}-${seq}`,
    type,
    label: "",
    required: false,
    options: isChoice(type) ? defaultOptions() : [],
    max: type === "rating" ? 5 : undefined,
  };
}

/**
 * Builds a list of form fields — surveys, checklists, inspection forms,
 * custom intake forms. Controlled: the caller owns `fields`. Pair with
 * `FormPreview` to show the result side by side.
 */
export function FormBuilder({
  fields,
  onChange,
  className,
}: {
  fields: BuilderField[];
  onChange: (fields: BuilderField[]) => void;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const update = (id: string, patch: Partial<BuilderField>) =>
    onChange(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const move = (index: number, dir: -1 | 1) => {
    const next = [...fields];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item!);
    onChange(next);
  };

  return (
    <div className={cn("space-y-3", className)}>
      {fields.map((field, index) => (
        <div key={field.id} className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">{t("ui.formBuilder.questionN", { n: index + 1 })}</span>
            <div className="flex gap-1">
              <Button type="button" size="iconSm" variant="ghost" aria-label={t("ui.formBuilder.moveUp")} disabled={index === 0} onClick={() => move(index, -1)}>
                <CaretUp />
              </Button>
              <Button type="button" size="iconSm" variant="ghost" aria-label={t("ui.formBuilder.moveDown")} disabled={index === fields.length - 1} onClick={() => move(index, 1)}>
                <CaretDown />
              </Button>
              <Button type="button" size="iconSm" variant="ghost" aria-label={t("ui.formBuilder.remove")} onClick={() => onChange(fields.filter((f) => f.id !== field.id))}>
                <Trash />
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
            <div className="space-y-1">
              <Label htmlFor={`${field.id}-label`}>{t("ui.formBuilder.question")}</Label>
              <Input id={`${field.id}-label`} value={field.label} placeholder={t("ui.formBuilder.questionPlaceholder")} onChange={(e) => update(field.id, { label: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${field.id}-type`}>{t("ui.formBuilder.type")}</Label>
              <Select
                id={`${field.id}-type`}
                value={field.type}
                onChange={(e) => {
                  const type = e.target.value as BuilderFieldType;
                  update(field.id, {
                    type,
                    options: isChoice(type) ? (field.options.length ? field.options : defaultOptions()) : [],
                    max: type === "rating" ? (field.max ?? 5) : undefined,
                  });
                }}
              >
                {BUILDER_FIELD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`ui.formBuilder.types.${type}`)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${field.id}-help`}>{t("ui.formBuilder.help")}</Label>
            <Input id={`${field.id}-help`} value={field.helpText ?? ""} onChange={(e) => update(field.id, { helpText: e.target.value || undefined })} />
          </div>

          {isChoice(field.type) ? (
            <div className="space-y-2">
              <Label>{t("ui.formBuilder.options")}</Label>
              {field.options.map((opt, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    value={opt}
                    aria-label={t("ui.formBuilder.option", { n: i + 1 })}
                    onChange={(e) => update(field.id, { options: field.options.map((o, j) => (j === i ? e.target.value : o)) })}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={t("ui.formBuilder.removeOption")}
                    disabled={field.options.length <= 2}
                    onClick={() => update(field.id, { options: field.options.filter((_, j) => j !== i) })}
                  >
                    <Trash />
                  </Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => update(field.id, { options: [...field.options, t("ui.formBuilder.option", { n: field.options.length + 1 })] })}>
                <Plus /> {t("ui.formBuilder.addOption")}
              </Button>
            </div>
          ) : null}

          {field.type === "rating" ? (
            <div className="w-40 space-y-1">
              <Label htmlFor={`${field.id}-max`}>{t("ui.formBuilder.maxScale")}</Label>
              <Input id={`${field.id}-max`} type="number" min={3} max={10} value={field.max ?? 5} onChange={(e) => update(field.id, { max: Number(e.target.value) || 5 })} />
            </div>
          ) : null}

          <div className="flex items-center gap-2 text-sm">
            <Switch id={`${field.id}-req`} aria-labelledby={`${field.id}-req-label`} checked={field.required} onCheckedChange={(v) => update(field.id, { required: v })} />
            <span id={`${field.id}-req-label`}>{t("ui.formBuilder.required")}</span>
          </div>
        </div>
      ))}

      <Button type="button" variant="outline" onClick={() => onChange([...fields, newBuilderField()])}>
        <Plus /> {t("ui.formBuilder.addQuestion")}
      </Button>
    </div>
  );
}

/** Renders `BuilderField[]` as a fillable form (local state) — the respondent's view. */
export function FormPreview({ fields, className }: { fields: BuilderField[]; className?: string }) {
  const { t } = useTranslation("common");
  const [rating, setRating] = useState<Record<string, number>>({});
  return (
    <div className={cn("space-y-5", className)}>
      {fields.map((f, i) => (
        <div key={f.id} className="space-y-1.5">
          <p className="text-sm font-medium">
            {i + 1}. {f.label || <span className="text-muted-foreground">{t("ui.formBuilder.emptyQuestion")}</span>}
            {f.required ? <span className="text-danger"> *</span> : null}
          </p>
          {f.helpText ? <p className="text-xs text-muted-foreground">{f.helpText}</p> : null}
          {f.type === "short_text" ? <Input /> : null}
          {f.type === "long_text" ? <Textarea rows={3} /> : null}
          {f.type === "number" ? <Input type="number" /> : null}
          {f.type === "date" ? <Input type="date" /> : null}
          {isChoice(f.type) ? (
            <div className="space-y-1.5">
              {f.options.map((o, j) => (
                <label key={j} className="flex items-center gap-2 text-sm">
                  <input type={f.type === "single_select" ? "radio" : "checkbox"} name={f.id} className="accent-[var(--primary)]" />
                  {o}
                </label>
              ))}
            </div>
          ) : null}
          {f.type === "yes_no" ? (
            <div className="flex gap-4 text-sm">
              {[t("ui.formBuilder.yes"), t("ui.formBuilder.no")].map((o) => (
                <label key={o} className="flex items-center gap-2">
                  <input type="radio" name={f.id} className="accent-[var(--primary)]" />
                  {o}
                </label>
              ))}
            </div>
          ) : null}
          {f.type === "rating" ? (
            <div className="flex gap-1">
              {Array.from({ length: f.max ?? 5 }, (_, n) => n + 1).map((n) => (
                <button key={n} type="button" aria-label={`${n}`} onClick={() => setRating((r) => ({ ...r, [f.id]: n }))}>
                  <Star className={cn("size-6", (rating[f.id] ?? 0) >= n ? "text-warning" : "text-muted-foreground/40")} weight={(rating[f.id] ?? 0) >= n ? "fill" : "regular"} />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
