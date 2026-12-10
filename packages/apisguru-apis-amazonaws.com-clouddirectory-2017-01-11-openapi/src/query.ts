/** Query-string helpers shared by the SDK client. */

/** A single query parameter value. */
export type QueryValue = string | number | boolean | undefined;

/** Appends defined, non-empty query parameters to a URL. */
export function appendQuery(url: URL, params: Record<string, QueryValue>): URL {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url;
}
