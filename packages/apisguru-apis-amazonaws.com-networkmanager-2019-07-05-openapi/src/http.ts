/**
 * Query-string and URL helpers for AWS REST-JSON endpoints.
 *
 * Every request URL is derived from the configured base origin so a hostile
 * path can never redirect a request to a foreign host (SSRF guard), and every
 * substituted path/query value is screened for traversal, encoded separators
 * and control characters before it reaches the URL.
 */
import { assertSafeKey, assertSafePathValue, MAX_VALUE_LENGTH, InvalidInputError } from "./security";

/** Values accepted for one query-string parameter. */
export type QueryValue = string | number | boolean | Array<string | number> | undefined;

/** Query-string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameters keyed by the template placeholder name. */
export type PathParams = Record<string, string | number>;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or dot-segment paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (/[\u0000-\u001f\u007f]/.test(relative)) {
    throw new Error("Refusing to send a request containing control characters");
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
 * @throws Error when a placeholder has no value or its value is unsafe.
 */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    assertSafeKey(key, "path template");
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}" for ${template}`);
    }
    assertSafePathValue(key, value);
    return encodeURIComponent(String(value));
  });
}

/**
 * Inserts query parameters before the `#fragment` of `path` so operation
 * selectors embedded in the fragment stay intact. Array values repeat the key.
 *
 * @throws InvalidInputError when a key is a prototype-polluting name or a value
 *   is oversized or contains control characters.
 */
export function appendQuery(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key, "query parameters");
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, assertSafeQueryValue(key, item));
      }
    } else {
      search.append(key, assertSafeQueryValue(key, value));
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

function assertSafeQueryValue(key: string, value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length > MAX_VALUE_LENGTH) {
    throw new InvalidInputError(`Query parameter "${key}" exceeds ${MAX_VALUE_LENGTH} characters`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new InvalidInputError(`Query parameter "${key}" contains control characters`);
  }
  return raw;
}
