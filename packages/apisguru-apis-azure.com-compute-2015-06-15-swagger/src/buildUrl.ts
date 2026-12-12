/** Value accepted as a query-string parameter. */
export type QueryEntry = string | number | boolean | null | undefined;

/**
 * Copy query values into a plain object, dropping empty ones (`undefined`,
 * `null` and `""`).
 *
 * Assignment into a fresh object literal is deliberate: a `__proto__` key can
 * never become an own property, so it is silently dropped instead of being
 * forwarded to the URL, while `constructor` and `prototype` survive and are
 * rejected by the caller's key check.
 */
export function presentQuery(query: Record<string, QueryEntry>): Record<string, QueryEntry> {
  const out: Record<string, QueryEntry> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}
