/**
 * Query parameter types shared by the Lookout for Metrics SDK.
 *
 * `QueryParams` is intentionally an index-signature type so any object
 * literal (including the typed `PageQuery`) is assignable to it.
 */

/** Query string values accepted by the operations that expose one. */
export type QueryParams = Record<string, string | number | readonly string[] | undefined>;

/** Pagination query parameters shared by the list operations. */
export type PageQuery = QueryParams & {
  MaxResults?: string;
  NextToken?: string;
};
