/**
 * Types for the GlobalWineScore API, derived from
 * `specs/valid/apisguru-apis-globalwinescore.com-8234aab51481d37a30757d925b7f4221a659427e-openapi.json`.
 */

/** Wine colours accepted by the `color` filter (lowercase, per the spec). */
export type WineColor = "red" | "white" | "pink";

/** Fields usable with the `ordering` filter; a leading `-` sorts descending. */
export type GwsOrdering = "date" | "-date" | "score" | "-score";

/** The rendering format, controlled by the `Accept` header or `format` query parameter. */
export type GwsFormat = "json" | "xml";

/** A value the transport can serialise into a query string. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/** A single GlobalWineScore record. */
export interface GlobalWineScore {
  wine: string;
  wine_id: number;
  wine_slug: string;
  appellation: string;
  appellation_slug: string;
  color: string;
  wine_type: string;
  regions: string[];
  country: string;
  classification: string | null;
  vintage: string;
  date: string;
  is_primeurs: boolean;
  score: number;
  confidence_index: string;
  journalist_count: number;
  lwin: number | null;
  lwin_11: number | null;
}

/** Paginated envelope returned by every list operation. */
export interface PaginatedGlobalWineScores {
  count: number;
  next: string | null;
  previous: string | null;
  results: GlobalWineScore[];
}

/** Documented query filters shared by the historical and latest score listings. */
export interface GlobalWineScoreFilters {
  /** Exact wine `id`; repeat the parameter to filter on several wines. */
  wine_id?: number[];
  /** Vintage to search against, e.g. `"2000"`. */
  vintage?: string;
  /** Lowercase wine colour. */
  color?: WineColor;
  /** Only show en primeur GlobalWineScores. */
  is_primeurs?: boolean;
  /** L-WIN wine identifier. */
  lwin?: string;
  /** L-WIN wine/vintage identifier. */
  lwin_11?: string;
  /** Number of results per page (default 100). */
  limit?: number;
  /** Initial index from which to return results. */
  offset?: number;
  /** Field to order by (default `-date`). */
  ordering?: GwsOrdering;
  /** Response format, equivalent to the `Accept` header. */
  format?: GwsFormat;
}

/** Query accepted by the list operations: the documented filters plus the transport index signature. */
export type GlobalWineScoreQuery = GlobalWineScoreFilters & Record<string, QueryValue>;

/** Error payload returned by the API on failure (always carries `detail`). */
export interface ApiErrorBody {
  detail: string;
}
