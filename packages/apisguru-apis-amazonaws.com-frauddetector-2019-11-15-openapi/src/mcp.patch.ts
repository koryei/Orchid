/**
 * Pagination helpers shared by the SDK and the MCP tool layer.
 *
 * Amazon Fraud Detector declares `maxResults` and `nextToken` as query-string
 * parameters on its paginated operations, while every other field travels in
 * the AWS JSON 1.1 request body. These helpers pick the query parameters out
 * of an already validated input object so both layers stay consistent.
 */
import type { QueryParams } from "./client";
import { UNSAFE_KEYS, sanitizeHeaderValue } from "./security";

/** Names of the fields the OpenAPI document declares as query parameters. */
export const QUERY_PARAM_NAMES = ["maxResults", "nextToken"] as const;

/**
 * Extracts the declared query parameters from an input object.
 *
 * Only strings and numbers are forwarded (never objects that would be
 * stringified into `[object Object]`), prototype-polluting names are ignored,
 * and CRLF sequences are refused so a value cannot inject a header.
 * Returns `undefined` when none are present.
 */
export function toQueryParams(input: Readonly<Record<string, unknown>>): QueryParams | undefined {
  const query: Record<string, string | number> = {};
  for (const name of QUERY_PARAM_NAMES) {
    if (UNSAFE_KEYS.has(name)) {
      continue;
    }
    const value = input[name];
    if (typeof value === "string") {
      query[name] = sanitizeHeaderValue(value);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      query[name] = value;
    }
  }
  return Object.keys(query).length > 0 ? query : undefined;
}
