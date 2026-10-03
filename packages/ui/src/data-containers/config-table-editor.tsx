import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Icon } from "@phosphor-icons/react";
import type { OrgLevel } from "@ozwals/types";
import { toast } from "sonner";
import { ClockCounterClockwise, Pencil, Plus, ArrowCounterClockwise } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Badge } from "../badge";
import { Button } from "../button";
import { Input } from "../input";
import { Select } from "../select";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../dialog";

/**
 * Schema-driven configuration tables.
 *
 * SAP maintains almost all of its customizing through one generic table
 * editor (SM30): you declare a table's key fields and data fields, and the
 * same screen maintains it. That is what this models — a new configuration
 * table is a schema declaration, never a new component.
 *
 * This component has no built-in store,
 * auth, org-structure, or i18n dependency. Row storage, the current actor,
 * and the scope label a caller wants displayed are all passed in as props —
 * see `rows`, `onSave`, `onDelete`, `onReset`, `changeLog`, and `scopeLabel`
 * below.
 */

// Tipe tabel konfigurasi tinggal bersama editornya, di sini. Versi lama memakai
// label string polos sementara katalog ERP sudah pindah ke kunci i18n — dua
// definisi bernama sama yang perlahan menjauh adalah cara bug diam-diam masuk.
export type ConfigFieldType = "text" | "number" | "select" | "boolean";

export type ConfigField = {
  /** Column name. Also the form field name and the change-document field. */
  name: string;
  /**
   * i18n key for the column header.
   *
   * Ignored when `label` is set. A table whose shape comes from the server has
   * no key to point at — see `label`.
   */
  labelKey: string;
  /**
   * Header text, used verbatim and never passed through i18n.
   *
   * For tables the **server** describes: their columns are database column
   * names, and there is no translation to look up. Passing one through `t()`
   * anyway is not merely useless — a column called `status` collides with a
   * real key that happens to be an object, and i18next renders the header as
   * "key 'status (id)' returned an object instead of string."
   */
  label?: string;
  type: ConfigFieldType;
  /** Required for `select`. Labels resolve through i18n when `labelKey` is set. */
  options?: Array<{ value: string; labelKey?: string; label?: string }>;
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  /** Help text under the input — the business meaning, not the format. */
  helpKey?: string;
  /** Codes and identifiers read better monospaced, and are upper-cased on save. */
  code?: boolean;
  /** Hidden from the list, shown in the editor. Keeps wide tables readable. */
  detailOnly?: boolean;
};

/**
 * The organisational level a table's rows belong to.
 *
 * SAP keys nearly every customizing table by an org level, because the same
 * setting legitimately differs per company or per site. The template carries
 * the concept before it knows Ozwals' actual org units, because retrofitting a
 * scope column into tables that already hold data never migrates cleanly —
 * there is no way to know afterwards which company an old row belonged to.
 *
 * Narrowed from `OrgLevel` rather than declared beside it: configuration stops
 * at the site, while documents go two levels further down into locations and
 * sales channels. Two lists would drift; a narrowing cannot.
 */
export type ConfigScopeLevel = Extract<OrgLevel, "client" | "company" | "site">;

export type ConfigTableSchema = {
  id: string;
  labelKey: string;
  descriptionKey: string;
  icon: Icon;
  scope: ConfigScopeLevel;
  /** Identity. Immutable once the row exists. */
  keyFields: ConfigField[];
  dataFields: ConfigField[];
  /**
   * Rows carry `validFrom`/`validTo` instead of an active flag.
   *
   * A tax rate that changed in July does not become false — last year's
   * invoices still have to reprice at last year's rate. An active flag throws
   * that away; a validity period keeps it.
   */
  validity?: boolean;
  /** Permission code needed to maintain the table. */
  permission?: string;
};

export type ConfigRow = {
  /** `scope|key1|key2…` — derived, never typed by a user. */
  id: string;
  /** Org unit id, or `*` for client-wide. */
  scope: string;
  values: Record<string, string | number | boolean>;
  /** ISO dates. Absent `validTo` means open-ended. */
  validFrom?: string;
  validTo?: string;
};

/** Row identity: the scope plus every key field, in declaration order. */

/** Identitas baris: scope + seluruh key field, digabung. */
/**
 * Riwayat perubahan satu tabel konfigurasi. Tipe lokal editor — bukan bagian
 * dari skema tabelnya — jadi tinggal di sini.
 */
export type ConfigChangeLogEntry = {
  id: string;
  action: "create" | "update" | "delete" | "post" | "cancel";
  objectId: string;
  field?: string;
  oldValue?: string;
  newValue?: string;
  changedBy: string;
  changedAt: string;
};

export function configRowId(
  schema: ConfigTableSchema,
  scope: string,
  values: ConfigRow["values"],
): string {
  return [scope, ...schema.keyFields.map((field) => String(values[field.name] ?? ""))].join("|");
}

export function allFields(schema: ConfigTableSchema): ConfigField[] {
  return [...schema.keyFields, ...schema.dataFields];
}

/** Columns the list shows — `detailOnly` fields are editor-only. */
export function listFields(schema: ConfigTableSchema): ConfigField[] {
  return allFields(schema).filter((field) => !field.detailOnly);
}

type Draft = {
  values: Record<string, string>;
  validFrom: string;
  validTo: string;
};

function toDraft(schema: ConfigTableSchema, row: ConfigRow | null): Draft {
  const values: Record<string, string> = {};
  for (const field of allFields(schema)) {
    const value = row?.values[field.name];
    values[field.name] = value === undefined || value === null ? "" : String(value);
  }
  return {
    values,
    validFrom: row?.validFrom ?? "",
    validTo: row?.validTo ?? "",
  };
}

/** A validity window that has not started or has already ended is not in force. */
function inForce(row: ConfigRow, today: string): boolean {
  if (row.validFrom && row.validFrom > today) return false;
  if (row.validTo && row.validTo < today) return false;
  return true;
}

function FieldInput({
  field,
  value,
  onChange,
  disabled,
  invalid,
}: {
  field: ConfigField;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const { t } = useTranslation();
  if (field.type === "select") {
    return (
      <Select
        value={value}
        disabled={disabled}
        aria-invalid={invalid}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">—</option>
        {(field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.labelKey ? t(option.labelKey) : (option.label ?? String(option.value))}
          </option>
        ))}
      </Select>
    );
  }

  return (
    <Input
      value={value}
      disabled={disabled}
      aria-invalid={invalid}
      inputMode={field.type === "number" ? "decimal" : undefined}
      maxLength={field.maxLength}
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        field.code && "font-mono uppercase",
        invalid && "border-danger focus-visible:border-danger",
      )}
    />
  );
}

export type ConfigTableLabel =
  | "add"
  | "changeLog"
  | "changeLogDescription"
  | "changeLogEmpty"
  | "changeLogTitle"
  | "close"
  | "duplicateKey"
  | "edit"
  | "editTitle"
  | "createTitle"
  | "empty"
  | "inForce"
  | "keyField"
  | "keyLocked"
  | "notInForce"
  | "reasonLabel"
  | "reasonPlaceholder"
  | "removed"
  | "reset"
  | "resetAction"
  | "save"
  | "validFrom"
  | "validity"
  | "validTo"
  | "validityHelp"
  | "validToHelp";

const DEFAULT_LABELS: Record<ConfigTableLabel, string> = {
  add: "Add",
  changeLog: "Change log",
  changeLogDescription: "Every create, edit and delete on this table.",
  changeLogEmpty: "Nothing has changed yet.",
  changeLogTitle: "Change log",
  close: "Close",
  duplicateKey: "A row with that key already exists.",
  edit: "Edit",
  editTitle: "Edit",
  createTitle: "Add",
  empty: "No rows yet.",
  inForce: "In force",
  keyField: "Key",
  keyLocked: "Key fields are locked once a row exists.",
  notInForce: "Not in force",
  reasonLabel: "Reason for this change",
  reasonPlaceholder: "Why this row is being added or changed",
  removed: "Row removed.",
  reset: "Reset",
  resetAction: "Reset to defaults",
  save: "Save",
  validFrom: "Valid from",
  validity: "Validity",
  validTo: "Valid to",
  validityHelp: "The day this row takes effect.",
  validToHelp: "Leave blank for open-ended.",
};

/**
 * Maintains any configuration table from its schema alone.
 *
 * This is the template's answer to SAP's SM30: declare a table's key fields
 * and data fields and this screen maintains it — list, create, edit, delete,
 * validity periods, and the change log. Adding the twentieth configuration
 * table costs a schema, not a twentieth component.
 *
 * Key fields are locked once a row exists. Changing identity is a delete plus
 * an insert, and pretending otherwise silently orphans everything that
 * referred to the old key.
 */
export function ConfigTableEditor({
  schema,
  rows,
  scopeLabel,
  changeLog = [],
  onSave,
  onDelete,
  onReset,
  reasonRequired = false,
  formatDate = (iso: string) => iso,
  formatDateTime = (iso: string) => iso,
  labels,
}: {
  schema: ConfigTableSchema;
  rows: ConfigRow[];
  /** How the caller wants the current scope described, e.g. "Company — Acme". */
  scopeLabel?: string;
  changeLog?: ConfigChangeLogEntry[];
  /**
   * Persist a created or edited row.
   *
   * `reason` is the *why*, and it is a second argument rather than a field on
   * the row because it belongs to the change, not to the record — the row that
   * comes back from the server does not carry it.
   *
   * Return a promise when the save goes to a server: the dialog stays open and
   * no success is announced until it resolves. Announcing "saved" before the
   * answer arrives turned every server rejection into a false success — the
   * dialog closed, "Save" flashed green, and the row quietly kept its old value.
   * A rejected promise keeps the dialog open with what was typed; the caller
   * shows why.
   */
  onSave: (row: ConfigRow, reason: string) => void | Promise<unknown>;
  /**
   * Absent means the table cannot be deleted from, and no delete control is
   * rendered. Configuration rows other rows point at are usually retired by
   * status rather than removed, so a backend that offers no delete is the
   * normal case — not a missing feature.
   */
  onDelete?: (id: string) => void;
  onReset?: () => void;
  /**
   * Demand a reason before saving.
   *
   * Off by default so the mock-backed screens keep their current behaviour.
   * On for anything writing to a real change log: a configuration change that
   * cannot be explained six months later is one somebody else will revert
   * because nobody knows why it is there.
   */
  reasonRequired?: boolean;
  formatDate?: (iso: string) => string;
  formatDateTime?: (iso: string) => string;
  labels?: Partial<Record<ConfigTableLabel, string>>;
}) {
  const { t } = useTranslation();
  const text = { ...DEFAULT_LABELS, ...labels };

  const [editing, setEditing] = useState<ConfigRow | null>(null);
  const [open, setOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(schema, null));
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  // Reason is per-change, so it is cleared every time the dialog opens rather
  // than remembered — a reason carried over from the previous edit would be
  // recorded against a change it does not describe.
  const [reason, setReason] = useState("");

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const columns = listFields(schema);

  const startCreate = () => {
    setEditing(null);
    setDraft(toDraft(schema, null));
    setErrors({});
    setReason("");
    setOpen(true);
  };

  const startEdit = (row: ConfigRow) => {
    setEditing(row);
    setDraft(toDraft(schema, row));
    setErrors({});
    setReason("");
    setOpen(true);
  };

  const setValue = (name: string, next: string) =>
    setDraft((current) => ({
      ...current,
      values: { ...current.values, [name]: next },
    }));

  const submit = async () => {
    const nextErrors: Record<string, boolean> = {};
    const values: ConfigRow["values"] = {};

    for (const field of allFields(schema)) {
      const raw = draft.values[field.name]?.trim() ?? "";
      const normalised = field.code ? raw.toUpperCase() : raw;

      if (field.required && normalised === "") nextErrors[field.name] = true;

      if (field.type === "number") {
        if (normalised === "") {
          values[field.name] = field.required ? Number.NaN : "";
        } else {
          const parsed = Number(normalised);
          const outOfRange =
            Number.isNaN(parsed) ||
            (field.min !== undefined && parsed < field.min) ||
            (field.max !== undefined && parsed > field.max);
          if (outOfRange) nextErrors[field.name] = true;
          values[field.name] = Number.isNaN(parsed) ? "" : parsed;
        }
      } else {
        values[field.name] = normalised;
      }
    }

    const scope = editing?.scope ?? "*";

    if (schema.validity && draft.validFrom === "") nextErrors.validFrom = true;
    if (schema.validity && draft.validFrom && draft.validTo && draft.validTo < draft.validFrom) {
      nextErrors.validTo = true;
    }

    const id = configRowId(schema, scope, values);
    // Key fields are the identity, so a duplicate is a collision, not an edit.
    if (!editing && rows.some((row) => row.id === id)) {
      for (const field of schema.keyFields) nextErrors[field.name] = true;
      setErrors(nextErrors);
      toast.error(text.duplicateKey);
      return;
    }

    if (reasonRequired && reason.trim() === "") nextErrors.__reason = true;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const saved = onSave(
      {
        id: editing?.id ?? id,
        scope,
        values,
        ...(schema.validity
          ? {
              validFrom: draft.validFrom,
              validTo: draft.validTo || undefined,
            }
          : {}),
      },
      reason.trim(),
    );
    try {
      await saved;
    } catch {
      return;
    }
    setOpen(false);
    toast.success(text.save);
  };

  const remove = () => {
    if (!editing || !onDelete) return;
    onDelete(editing.id);
    setOpen(false);
    toast.success(text.removed);
  };

  const display = (field: ConfigField, row: ConfigRow) => {
    const value = row.values[field.name];
    if (value === undefined || value === "" || value === null) return "—";
    if (field.type === "select") {
      const option = field.options?.find((entry) => String(entry.value) === String(value));
      if (option) return option.labelKey ? t(option.labelKey) : (option.label ?? String(value));
    }
    return String(value);
  };

  return (
    <>
      <div className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">{t(schema.labelKey)}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setLogOpen(true)}>
              <ClockCounterClockwise />
              {text.changeLog}
            </Button>
            {onReset ? (
              <Button variant="ghost" size="sm" onClick={onReset}>
                <ArrowCounterClockwise />
                {text.resetAction}
              </Button>
            ) : null}
            <Button size="sm" onClick={startCreate}>
              <Plus />
              {text.add}
            </Button>
          </div>
        </div>

        {/* Says which scope these rows belong to — the same table holds
            different rows for a different scope, and hiding that is how
            people edit the wrong one. */}
        {scopeLabel ? <p className="mb-3 text-xs text-muted-foreground">{scopeLabel}</p> : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                {columns.map((field) => (
                  <th
                    key={field.name}
                    className="px-2 py-2 text-xs font-medium text-muted-foreground first:pl-0"
                  >
                    {field.label ?? t(field.labelKey)}
                  </th>
                ))}
                {schema.validity ? (
                  <th className="px-2 py-2 text-xs font-medium text-muted-foreground">
                    {text.validity}
                  </th>
                ) : null}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const live = !schema.validity || inForce(row, today);
                return (
                  <tr
                    key={row.id}
                    className="border-b border-border/60 last:border-b-0 hover:bg-interactive-hover"
                  >
                    {columns.map((field) => (
                      <td
                        key={field.name}
                        className={cn(
                          "px-2 py-2.5 first:pl-0",
                          field.code && "font-mono text-xs",
                          !live && "text-muted-foreground",
                        )}
                      >
                        {display(field, row)}
                      </td>
                    ))}
                    {schema.validity ? (
                      <td className="whitespace-nowrap px-2 py-2.5">
                        <span className="flex items-center gap-2">
                          <Badge variant={live ? "success" : "neutral"}>
                            {live ? text.inForce : text.notInForce}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {row.validFrom ? formatDate(row.validFrom) : "—"}
                            {" – "}
                            {row.validTo ? formatDate(row.validTo) : "∞"}
                          </span>
                        </span>
                      </td>
                    ) : null}
                    <td className="py-2.5 pl-2 text-right">
                      <Button
                        variant="ghost"
                        size="iconSm"
                        onClick={() => startEdit(row)}
                        aria-label={text.edit}
                      >
                        <Pencil />
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (schema.validity ? 2 : 1)}
                    className="py-8 text-center text-xs text-muted-foreground"
                  >
                    {text.empty}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {/*
       * Uses the plain `Dialog` primitive directly, rather than
       * platform-ui's `FormModal`/`DetailModal`, because `packages/ui`
       * cannot depend on `packages/platform-ui` (the dependency is one-way:
       * platform-ui builds on ui, never the reverse). The edit-row dialog
       * below and the change-log dialog further down are both minimal
       * stand-ins for that reason.
       */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{editing ? text.editTitle : text.createTitle}</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {allFields(schema).map((field) => {
              const locked = Boolean(editing) && schema.keyFields.includes(field);
              return (
                <label key={field.name} className="block">
                  <span className="text-sm font-medium text-foreground">
                    {field.label ?? t(field.labelKey)}
                    {schema.keyFields.includes(field) ? (
                      <span className="ml-1.5 rounded bg-muted px-1.5 py-px text-micro font-normal uppercase tracking-wide text-muted-foreground">
                        {text.keyField}
                      </span>
                    ) : null}
                  </span>
                  {field.helpKey || locked ? (
                    <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                      {locked ? text.keyLocked : field.helpKey ? t(field.helpKey) : null}
                    </span>
                  ) : null}
                  <span className="mt-2 block">
                    <FieldInput
                      field={field}
                      value={draft.values[field.name] ?? ""}
                      onChange={(next) => setValue(field.name, next)}
                      disabled={locked}
                      invalid={errors[field.name]}
                    />
                  </span>
                </label>
              );
            })}

            {schema.validity ? (
              <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-foreground">{text.validFrom}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                    {text.validityHelp}
                  </span>
                  <Input
                    type="date"
                    value={draft.validFrom}
                    aria-invalid={errors.validFrom}
                    onChange={(event) => setDraft((c) => ({ ...c, validFrom: event.target.value }))}
                    className="mt-2"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-foreground">{text.validTo}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                    {text.validToHelp}
                  </span>
                  <Input
                    type="date"
                    value={draft.validTo}
                    aria-invalid={errors.validTo}
                    onChange={(event) => setDraft((c) => ({ ...c, validTo: event.target.value }))}
                    className="mt-2"
                  />
                </label>
              </div>
            ) : null}

            {/* The why, next to the what. It goes into the change log with the
                row, so whoever reads the history six months from now sees the
                reason beside the values it changed — not in a separate note
                nobody thinks to look for. */}
            {reasonRequired ? (
              <label className="block text-sm">
                <span className="text-muted-foreground">{text.reasonLabel}</span>
                <Input
                  value={reason}
                  aria-invalid={errors.__reason}
                  placeholder={text.reasonPlaceholder}
                  onChange={(event) => setReason(event.target.value)}
                  className="mt-2"
                />
              </label>
            ) : null}
          </DialogBody>
          <DialogFooter>
            {editing && onDelete ? (
              <Button variant="outline" size="sm" onClick={remove}>
                {text.reset}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {text.close}
            </Button>
            <Button size="sm" onClick={() => void submit()}>
              {text.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={logOpen} onOpenChange={setLogOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{text.changeLogTitle}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {changeLog.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                {text.changeLogEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {changeLog.map((entry) => (
                  <li key={entry.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <Badge
                        variant={
                          entry.action === "delete"
                            ? "danger"
                            : entry.action === "create"
                              ? "success"
                              : "info"
                        }
                      >
                        {entry.action}
                      </Badge>
                      <span className="font-mono text-xs text-foreground">{entry.objectId}</span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {entry.changedBy} · {formatDateTime(entry.changedAt)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {entry.field ? (
                        <>
                          <span className="text-foreground">{entry.field}</span>{" "}
                          <span className="line-through">{entry.oldValue}</span>
                          {" → "}
                          <span className="text-foreground">{entry.newValue}</span>
                        </>
                      ) : (
                        (entry.newValue ?? entry.oldValue)
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </DialogBody>
          <DialogFooter>
            <Button size="sm" onClick={() => setLogOpen(false)}>
              {text.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
