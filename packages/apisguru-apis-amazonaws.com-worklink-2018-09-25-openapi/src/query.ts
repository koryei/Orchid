/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * may live in the URL fragment (`/#X-Amz-Target=...` or `/tags/{arn}#tagKeys`).
 */

/** Value accepted for a single query parameter. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/**
 * Inserts query parameters before the `#fragment` of `path` so selectors and
 * pagination parameters stay on the wire together. `undefined` and empty
 * values are dropped; array values are repeated once per item.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      entries.push([key, String(value)]);
    } else {
      for (const item of value) {
        entries.push([key, item]);
      }
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
