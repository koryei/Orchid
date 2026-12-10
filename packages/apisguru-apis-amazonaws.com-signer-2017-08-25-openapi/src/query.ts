/**
 * Query-string helpers for endpoints whose selector lives in the URL fragment
 * (for example `/tags/{resourceArn}#tagKeys`).
 */

/** One query parameter value accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/**
 * Inserts query parameters before the `#fragment` of `path` so parameters stay
 * on the wire without disturbing the fragment selector. `undefined`, `null`
 * and empty-string values are dropped; arrays are expanded into repeated keys.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
