/**
 * Origin-locked URL construction helpers for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * or path parameter can never redirect a request to a foreign host.
 */

/** Value accepted for a `{placeholder}` in an OpenAPI path template. */
export type PathParam = string | number;

/** Value accepted for a query string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | undefined;

/**
 * Substitutes `{name}` placeholders in `template` with URL-encoded values.
 *
 * @throws Error when a parameter is missing, empty, or contains traversal,
 *   backslash, or CRLF sequences.
 */
export function fillPath(
  template: string,
  params: Record<string, PathParam | undefined> = {}
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.split("#")[0] ?? rawKey;
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    if (text.length === 0 || text.includes("..") || text.includes("\\") || /[\r\n]/.test(text)) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(text);
  });
}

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
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * values are dropped and array values repeat the key.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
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
