/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin, so a hostile
 * path can never redirect a request to a foreign host (SSRF guard).
 */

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
 * Substitutes `{name}` placeholders in a path template with encoded values.
 * Unknown placeholders are left untouched.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (placeholder: string, key: string) => {
    const value = params[key];
    return value === undefined ? placeholder : encodeURIComponent(value);
  });
}

/** A scalar that may appear in a query string; `undefined` means "omit". */
export type QueryValue = string | number | boolean | undefined;

/**
 * Appends already-flattened query entries to `path`, preserving any fragment
 * and any query string the path already carries.
 */
export function appendEntries(path: string, entries: ReadonlyArray<[string, string]>): string {
  if (entries.length === 0) {
    return path;
  }
  const pairs: string[][] = entries.map(([key, value]) => [key, value]);
  const qs = new URLSearchParams(pairs).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Appends scalar query parameters to `path`. `undefined` values are dropped so
 * optional parameters simply disappear from the request.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    entries.push([key, String(value)]);
  }
  return appendEntries(path, entries);
}
