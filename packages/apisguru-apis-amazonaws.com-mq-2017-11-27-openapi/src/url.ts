/**
 * Origin-locked URL construction, query serialisation and path templating.
 *
 * Every request URL is derived from a configured base origin, so a hostile
 * path segment can never redirect a request to a foreign host (SSRF guard).
 */
import { assertSafeKey, assertSafeSegment, sanitizeHeaderValue } from "./security";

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

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty string values are dropped, arrays are repeated as `key=a&key=b`.
 *
 * Keys are refused when they could pollute a prototype; keys and values are
 * refused when they carry CRLF or other control characters.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    const safeKey = sanitizeHeaderValue(assertSafeKey(key));
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(safeKey, sanitizeHeaderValue(String(item)));
      }
    } else {
      search.append(safeKey, sanitizeHeaderValue(String(value)));
    }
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

/**
 * Substitutes `{name}` placeholders in an OpenAPI path template with
 * percent-encoded values.
 *
 * @throws Error when a placeholder has no supplied value, or when a value tries
 * to traverse (`../`, `%2e%2e`, encoded slashes) out of its slot.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafeSegment(value));
  });
}
