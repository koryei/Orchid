/**
 * Path-template and query-string helpers for the SDK.
 */

/**
 * Substitutes `{name}` placeholders in `template` with percent-encoded values.
 *
 * @throws Error when a placeholder has no supplied value.
 */
export function expandPath(
  template: string,
  params: Record<string, string | number | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Query value accepted by {@link appendQuery}. */
export type QueryValue = string | number | readonly string[] | undefined;

/**
 * Inserts query parameters before the `#fragment` of `path` so array
 * parameters repeat the key and pagination parameters stay on the wire
 * without disturbing the fragment. `undefined` and empty values are dropped.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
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
    if (value === "") {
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
