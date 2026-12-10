/**
 * Shared query-parameter plumbing for the Google-style "global parameters"
 * that every operation of the Backup and DR API accepts.
 */

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The global query parameter names defined by the OpenAPI document. */
export const GLOBAL_KEYS = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
] as const;

/** Union of the documented global query parameter names. */
export type GlobalKey = (typeof GLOBAL_KEYS)[number];

/** Common Google query parameters accepted by every operation. */
export type GlobalParams = {
  readonly [K in GlobalKey]?: QueryValue;
};

/** Project only the documented global parameters into a query record. */
export function globalQuery(params: GlobalParams): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key of GLOBAL_KEYS) {
    const value = params[key];
    if (value !== undefined && value !== null) {
      out[key] = value;
    }
  }
  return out;
}
