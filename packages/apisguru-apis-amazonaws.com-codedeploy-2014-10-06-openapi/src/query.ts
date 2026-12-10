/** Query-string values accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null;

/**
 * Appends query parameters to a path, preserving any existing query string and
 * fragment. Undefined and null values are dropped.
 */
export function appendQuery(path: string, query: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    params.append(key, String(value));
  }
  const search = params.toString();
  if (search.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${search}${tail}`;
}
