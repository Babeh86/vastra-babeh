/**
 * List-query parameters — the other half of the cross-repo contract.
 *
 * `packages/ui`'s `data-table`, `list-filter-bar` and `analytical-table` all
 * need to ask the server for a page, a sort and a filter. Before this file
 * each of them would have had to invent its own parameter names, and the
 * server would have had to accept all of them.
 *
 * SCOPE, DELIBERATELY NARROW
 * --------------------------------------------------------------------------
 * API contracts are not written ahead of the scope that needs them.
 * So `page`, `pageSize` and `sort` are specified here because every list
 * screen in the rilis dasar needs exactly them, while the filter grammar is
 * left as an opaque record: the operators an ERP eventually wants (ranges,
 * `in`, null-vs-empty, as-of dates) are a decision for the sprint that first
 * needs them, and guessing now would produce a contract nobody can honour.
 */

export type SortDirection = "asc" | "desc";

export interface SortSpec {
  /** Field name as the API exposes it, not the column label. */
  field: string;
  direction: SortDirection;
}

export interface ListQuery {
  /** 1-based; omit for the first page. */
  page?: number;
  pageSize?: number;
  /**
   * Multi-column sort, most significant first. An ERP list is routinely
   * sorted by two keys (date then document number), so this is a list from
   * the start rather than a single field that has to be widened later.
   */
  sort?: SortSpec[];
  /**
   * Field-keyed filter values. Values are strings because they arrive from
   * URL state and from text inputs; the server parses them against the
   * field's real type.
   *
   * The grammar of a value (plain equality today) is intentionally
   * unspecified here — see the scope note above.
   */
  filter?: Record<string, string>;
}

/** Serialised sort, as it appears in the query string: `date:desc,docNo:asc`. */
export function serialiseSort(sort: SortSpec[]): string {
  return sort.map((s) => `${s.field}:${s.direction}`).join(",");
}
