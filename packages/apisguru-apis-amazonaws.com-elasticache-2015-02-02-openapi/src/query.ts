/**
 * Query-string helper for the SDK.
 */

/** Query value accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/**
 * Appends `params` to `path` as a query string, dropping `undefined` values.
 * Array values repeat the key once per item, matching the AWS Query protocol.
 */
export function appendQuery(path: string, params: Record<string, QueryValue> = {}): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, String(item)]);
      }
      continue;
    }
    entries.push([key, String(value)]);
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
