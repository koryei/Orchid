/**
 * Query string helpers shared by the SDK client and the MCP server.
 */

/** One query parameter value accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null;

/**
 * Serialises `params` and appends them to `path`.
 *
 * Undefined and null values are dropped, keys keep their insertion order and
 * every value is percent-encoded through `URLSearchParams`.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    search.append(key, String(value));
  }
  const query = search.toString();
  if (query.length === 0) {
    return path;
  }
  return path.includes("?") ? `${path}&${query}` : `${path}?${query}`;
}
