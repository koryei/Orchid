/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin, so a hostile
 * path value can never redirect a request to a foreign host (SSRF guard) or
 * climb out of the configured path prefix (traversal guard).
 */
import { assertSafeKey } from "./guard";

/** A query parameter value accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

const MAX_DECODE_PASSES = 3;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Percent-decodes `value` repeatedly, tolerating malformed escapes. */
function fullyDecode(value: string): string {
  let current = value;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or dot-segment paths that would escape the base origin
 * or normalise outside the requested path. Traversal segments are detected
 * after repeated percent-decoding, so `%2e%2e` and `..%2f` are refused too.
 *
 * @throws Error when the resolved URL is not on the base origin or when the
 * path contains traversal segments.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const rawPath = relative.split(/[?#]/)[0] ?? relative;
  const decoded = fullyDecode(rawPath);
  if (decoded.includes("\u0000") || decoded.includes("\\")) {
    throw new Error("Refusing to send a request with a hostile path");
  }
  for (const segment of decoded.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Refusing to send a request with a traversal segment");
    }
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (fullyDecode(url.pathname) !== decoded) {
    throw new Error("Refusing to send a request with a traversal segment");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values repeat the key.
 *
 * Prototype-mutating keys and control characters in keys are refused, so a
 * hostile parameter object can neither pollute a prototype nor split a query.
 *
 * @throws UnsafeInputError for a forbidden key or a control character.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key);
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Refusing a query parameter with a control character in its name");
    }
    if (value === undefined || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const item of value) {
        search.append(key, item);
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
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Encodes one path parameter so it cannot introduce extra path segments. */
export function pathSegment(value: string): string {
  return encodeURIComponent(value);
}
