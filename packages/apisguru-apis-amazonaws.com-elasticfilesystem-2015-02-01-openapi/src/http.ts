/**
 * URL and path helpers shared by every SDK method: path template filling with
 * strict parameter encoding, query string assembly and same-origin
 * resolution against the configured service endpoint.
 */

/** Value accepted for one query parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | undefined
  | null;

/** Map of query parameter name to one or more values. */
export type QueryParams = Record<string, QueryValue>;

/** Parameters substituted into a path template. */
export type PathParams = Record<string, string | number | boolean | undefined>;

/**
 * Normalises any plain object (including typed request parameter interfaces)
 * into the loose query map used by {@link appendQuery}.
 */
export function toQueryParams(input: object | undefined): QueryParams {
  const entries = Object.entries(input ?? {}) as Array<[string, QueryValue]>;
  const out: QueryParams = {};
  for (const [key, value] of entries) {
    out[key] = value;
  }
  return out;
}

/**
 * Encodes one path parameter, rejecting empty values, separators, traversal
 * sequences and control characters that could rewrite the request path.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /[\r\n\u0000-\u001f]/.test(raw) ||
    /%2e|%2f|%5c/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Substitutes `{name}` placeholders in a path template with encoded values. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Appends query parameters to a path. Array values expand into repeated keys;
 * `undefined` and `null` values are dropped.
 */
export function appendQuery(path: string, query: QueryParams): string {
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    const values: readonly (string | number | boolean)[] = Array.isArray(value) ? value : [value];
    for (const item of values) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  if (pairs.length === 0) {
    return path;
  }
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${pairs.join("&")}`;
}

/**
 * Resolves a relative request path against the configured base URL and refuses
 * anything that would escape to a foreign origin.
 */
export function resolveSameOrigin(baseUrl: string, relative: string): string {
  const base = new URL(baseUrl);
  const resolved = new URL(relative, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`Refusing to resolve foreign origin: ${relative}`);
  }
  return resolved.toString();
}
