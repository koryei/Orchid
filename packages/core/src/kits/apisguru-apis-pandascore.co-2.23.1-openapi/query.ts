/**
 * Query-string helpers of the PandaScore SDK: the filter/range/search deep
 * objects and the page/sort scalars of every index operation.
 */
import type { HttpQueryParams } from "../../origin-lock";

/** Value accepted as a query-string parameter (arrays append repeated keys). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Query map used internally by every request. */
export type QueryMap = Record<string, QueryValue>;

/** Deep object accepted by `filter`, `range` and `search` style parameters. */
export type DeepObjectValue = Record<string, string | number | boolean | readonly (string | number)[]>;

/** Pagination options shared by every index operation. */
export interface PageParams {
  page?: number;
  per_page?: number;
}

/** Generic listing options accepted by every index operation. */
export interface ListParams extends PageParams {
  sort?: string;
  filter?: DeepObjectValue;
  range?: DeepObjectValue;
  search?: DeepObjectValue;
}

/** Options accepted by `/additions`, `/changes`, `/deletions` and `/incidents`. */
export interface IncidentsParams extends PageParams {
  type?: string;
  since?: string;
  videogame?: string;
}

/** Flattens a deep object into `prefix[key]=value` entries, keys sorted. */
export function appendDeepObject(
  params: URLSearchParams,
  prefix: string,
  value: DeepObjectValue
): void {
  for (const key of Object.keys(value).sort()) {
    const entry = value[key];
    if (entry === undefined || entry === null) {
      continue;
    }
    if (Array.isArray(entry)) {
      for (const item of entry) {
        params.append(`${prefix}[${key}]`, String(item));
      }
    } else {
      params.append(`${prefix}[${key}]`, String(entry));
    }
  }
}

/** Page and page-size query of every paginated operation. */
export function pageQuery(params: PageParams): QueryMap {
  return { page: params.page, per_page: params.per_page };
}

/** Page plus incident filters. */
export function incidentsQuery(params: IncidentsParams): QueryMap {
  return {
    ...pageQuery(params),
    type: params.type,
    since: params.since,
    videogame: params.videogame,
  };
}

/** Page, sort and the three deep-object filters of a listing operation. */
export function listQuery(params: ListParams): QueryMap {
  const query: QueryMap = pageQuery(params);
  if (params.sort !== undefined && params.sort.length > 0) {
    query.sort = params.sort;
  }
  const deep = new URLSearchParams();
  if (params.filter !== undefined) {
    appendDeepObject(deep, "filter", params.filter);
  }
  if (params.range !== undefined) {
    appendDeepObject(deep, "range", params.range);
  }
  if (params.search !== undefined) {
    appendDeepObject(deep, "search", params.search);
  }
  for (const key of new Set(deep.keys())) {
    const values = deep.getAll(key);
    query[key] = values.length === 1 ? (values[0] ?? "") : values;
  }
  return query;
}

/** Narrows a query map to the shape the origin-locked URL builder accepts. */
export function asQueryParams(query: QueryMap): HttpQueryParams {
  const out: HttpQueryParams = {};
  for (const [key, value] of Object.entries(query)) {
    out[key] = value;
  }
  return out;
}
