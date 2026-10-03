/**
 * Response builders that speak the backend envelope — see
 * `@ozwals/types` `envelope.ts`. Every mock handler answers through these
 * two functions and nothing else, so a prototype screen that works against
 * the mock already works against the real backend.
 *
 *   ok   → `{ data, meta: { requestId, pagination? } }`
 *   fail → `{ error: { code, message, fieldErrors?, requestId, status } }`
 */
import { HttpResponse } from "msw";
import type { ApiErrorBody, FieldErrors, Pagination } from "@ozwals/types";

export function requestId(): string {
  return `mock-${Math.random().toString(36).slice(2, 10)}`;
}

export function ok<T>(data: T, opts: { status?: number; pagination?: Pagination } = {}) {
  return HttpResponse.json(
    { data, meta: { requestId: requestId(), ...(opts.pagination ? { pagination: opts.pagination } : {}) } },
    { status: opts.status ?? 200 },
  );
}

export function created<T>(data: T) {
  return ok(data, { status: 201 });
}

export function noContent() {
  return new HttpResponse(null, { status: 204 });
}

export function fail(status: number, code: string, message: string, fieldErrors?: FieldErrors) {
  const error: ApiErrorBody = { code, message, requestId: requestId(), status, ...(fieldErrors ? { fieldErrors } : {}) };
  return HttpResponse.json({ error }, { status });
}

/** 404 with a complete, already-localised sentence (build it with `say`). */
export const notFound = (message = "Not found.") => fail(404, "not_found", message);

/** 422 with per-field messages — what `FormModal` / form fields render under the input. */
export const invalid = (fieldErrors: FieldErrors, message = "Validation failed.") =>
  fail(422, "validation_failed", message, fieldErrors);

export const conflict = (code: string, message: string) => fail(409, code, message);
