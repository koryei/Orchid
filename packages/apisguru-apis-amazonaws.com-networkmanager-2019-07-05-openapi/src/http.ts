/**
 * Query-string and URL helpers for AWS REST-JSON endpoints.
 *
 * Every request URL is derived from the configured base origin so a hostile
 * path can never redirect a request to a foreign host (SSRF guard).
 */

/** Values accepted for one query-string parameter. */
export type QueryValue = string | number | boolean | Array<string | number> | undefined;

/** Query-string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameters keyed by the template placeholder name. */
export type PathParams = Record<string, string | number>;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Substitutes every `{placeholder}` of `template` with the matching value of
 * `params`, URI-encoding the value.
 *
 * @throws Error when a placeholder has no value.
 */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Inserts query parameters before the `#fragment` of `path` so operation
 * selectors embedded in the fragment stay intact. Array values repeat the key.
 */
export function appendQuery(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}
