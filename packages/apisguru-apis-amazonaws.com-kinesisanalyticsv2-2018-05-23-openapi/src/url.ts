/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a crafted path
 * can never redirect a request to a foreign host (SSRF guard).
 */

/** Rejects protocol-relative, backslash-smuggled or absolute paths. */
function isForeignPath(path: string): boolean {
  return path.startsWith("//") || path.includes("\\") || /^[a-z][a-z0-9+.-]*:/i.test(path);
}

/**
 * Resolves `path` against `baseUrl`, refusing any path that would escape the
 * base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (isForeignPath(path)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | readonly string[] | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped; array values are repeated once per item.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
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
