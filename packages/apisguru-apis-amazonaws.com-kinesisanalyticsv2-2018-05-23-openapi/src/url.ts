/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a crafted path
 * can never redirect a request to a foreign host (SSRF guard).
 */
import { UnsafeInputError, assertSafePathSegment, normalizePath } from "./guard";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const UNSAFE_QUERY_KEY = new Set(["__proto__", "constructor", "prototype"]);
const QUERY_CONTROL = /[\u0000-\u001f\u007f]/;

/** Rejects protocol-relative, backslash-smuggled or absolute paths. */
function isForeignPath(path: string): boolean {
  return path.startsWith("//") || path.includes("\\") || /^[a-z][a-z0-9+.-]*:/i.test(path);
}

/**
 * Resolves `path` against `baseUrl`, refusing any path that would escape the
 * base origin.
 *
 * @throws Error when the base URL is not a plain HTTP(S) origin or the
 * resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (!ALLOWED_PROTOCOLS.has(base.protocol) || base.username !== "" || base.password !== "") {
    throw new Error("Refusing to use a base URL that is not a plain HTTP origin");
  }
  if (isForeignPath(path)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing to send a request with embedded credentials");
  }
  return url.toString();
}

/**
 * Validates every segment of `path` against traversal, encoded-separator and
 * control-character smuggling, then returns the canonical form.
 *
 * @throws UnsafeInputError when a segment is hostile.
 */
export function sanitizePath(path: string): string {
  if (isForeignPath(path)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  for (const segment of path.split("/")) {
    if (segment.length === 0) {
      continue;
    }
    assertSafePathSegment(segment);
  }
  return normalizePath(path);
}

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | readonly string[] | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped; array values are repeated once per item.
 *
 * @throws UnsafeInputError when a key is a prototype-pollution key or a key or
 * value carries a control character.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (UNSAFE_QUERY_KEY.has(key) || QUERY_CONTROL.test(key)) {
      throw new UnsafeInputError("query parameter name is not allowed");
    }
    const items = Array.isArray(value) ? value : [String(value)];
    for (const item of items) {
      if (QUERY_CONTROL.test(item)) {
        throw new UnsafeInputError("query parameter value contains a control character");
      }
      search.append(key, item);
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
