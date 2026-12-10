/** Shared query/path parameter types used by the SDK and the MCP server. */

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Query parameters of a request. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameters of a request, keyed by template placeholder name. */
export type PathParams = Readonly<Record<string, string | number | boolean>>;

/** Drop empty query entries so request URLs stay minimal. */
export function compactQuery(input: Readonly<Record<string, unknown>>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
      continue;
    }
    if (Array.isArray(value)) {
      const items = value.filter(
        (item): item is string | number => typeof item === "string" || typeof item === "number"
      );
      if (items.length > 0) {
        query[key] = items;
      }
    }
  }
  return query;
}
