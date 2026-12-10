/**
 * URL and path helpers for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * or path parameter can never redirect a request to a foreign host (SSRF
 * guard) or smuggle a traversal / CRLF sequence into the request target.
 */

/** A query value, or a list of values that repeat the same key. */
export type QueryValue = string | number | boolean | undefined | null;

/** Query parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue | QueryValue[]>;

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
 * Escapes a single path parameter, rejecting traversal and header-injection
 * payloads before they can reach the request target.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Refusing to send a CRLF sequence in a path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Expands `{Name}` placeholders in a path template using `params`.
 *
 * @throws Error when a placeholder has no matching parameter.
 */
export function fillPath(
  template: string,
  params: Record<string, string | number | boolean> = {}
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`,
 * `null` and empty values are dropped; array values repeat the key.
 */
export function appendQuery(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null || item === "") continue;
        search.append(key, String(item));
      }
      continue;
    }
    if (value === undefined || value === null || value === "") continue;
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
