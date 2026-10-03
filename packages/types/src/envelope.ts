/**
 * The API envelope — a cross-repo contract, not an implementation detail.
 *
 * Every backend handler answers in one of exactly two shapes. This file is
 * the frontend mirror of those shapes and must match them field for field;
 * `packages/api-client` parses them and `packages/mock-server` produces them.
 */

/** Pagination for a list response. Absent on a single-resource response. */
export interface Pagination {
  /** 1-based. Page 1 is the first page; there is no page 0. */
  page: number;
  pageSize: number;
  /**
   * Total matching rows, not rows on this page.
   *
   * Jumlah baris, bukan uang. Namanya `total` karena itu yang dikirim backend
   *; mengganti namanya di sini akan memutus kontrak. `total` pada
   * dokumen tetap harus `Decimal`.
   */
  // eslint-disable-next-line ozwals-local/money-decimal -- row count, see above
  total: number;
  totalPages: number;
}

export interface ApiMeta {
  /** Server-issued request id; quote it in any bug report. */
  requestId: string;
  /** Present only for list responses. */
  pagination?: Pagination;
}

/** Success: `{"data": ..., "meta": {...}}`. */
export interface ApiSuccess<T> {
  data: T;
  meta: ApiMeta;
}

/**
 * Per-field validation messages, keyed by field name, as produced by
 * `internal/platform/validator`'s `FieldErrors`. Consumed by form components
 * to attach a message to the field that caused it.
 */
export type FieldErrors = Record<string, string[]>;

export interface ApiErrorBody {
  /** Stable machine-readable code; switch on this, never on `message`. */
  code: string;
  /** Human-readable, already localised by the server where applicable. */
  message: string;
  fieldErrors?: FieldErrors;
  requestId: string;
  /** Mirrors the HTTP status, so a caught error keeps it without the response. */
  status: number;
}

/** Failure: `{"error": {...}}`. */
export interface ApiFailure {
  error: ApiErrorBody;
}
