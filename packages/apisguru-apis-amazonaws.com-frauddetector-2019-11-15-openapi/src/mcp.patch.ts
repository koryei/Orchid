/**
 * Pagination helpers shared by the SDK and the MCP tool layer.
 *
 * Amazon Fraud Detector declares `maxResults` and `nextToken` as query-string
 * parameters on its paginated operations, while every other field travels in
 * the AWS JSON 1.1 request body. These helpers pick the query parameters out
 * of an already validated input object so both layers stay consistent.
 */
import type { QueryParams } from "./client";

/** Names of the fields the OpenAPI document declares as query parameters. */
export const QUERY_PARAM_NAMES = ["maxResults", "nextToken"] as const;

/**
 * Extracts the declared query parameters from an input object.
 *
 * Returns `undefined` when none are present so callers can skip building a
 * query string entirely.
 */
export function toQueryParams(input: Readonly<Record<string, unknown>>): QueryParams | undefined {
  const query: Record<string, string | number> = {};
  for (const name of QUERY_PARAM_NAMES) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      query[name] = value;
    }
  }
  return Object.keys(query).length > 0 ? query : undefined;
}
