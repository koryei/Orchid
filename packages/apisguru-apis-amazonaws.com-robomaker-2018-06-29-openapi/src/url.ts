/**
 * URL and path-parameter helpers for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 */
import { assertSafePathParam } from "./security";

const UNSAFE_PATH_CHARS = /[\u0000-\u001f\u007f\\]/;
const MAX_PATH_PARAM_LENGTH = 4096;

/**
 * Encodes one path parameter.
 *
 * `/` and `:` stay literal because AWS ARNs legitimately contain both, while
 * traversal sequences, percent-encoded separators, backslashes and control
 * characters are rejected.
 *
 * @throws Error when the value could escape its path segment.
 */
export function encodePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter is too long");
  }
  if (UNSAFE_PATH_CHARS.test(value) || value.includes("..")) {
    throw new Error("Unsafe path parameter");
  }
  assertSafePathParam(value);
  return encodeURIComponent(value).replace(/%2F/gi, "/").replace(/%3A/gi, ":");
}

/**
 * Substitutes `{name}` placeholders of `template` with encoded `params`.
 *
 * @throws Error when a placeholder has no matching parameter.
 */
export function fillPath(
  template: string,
  params: Record<string, string | number | boolean>
): string {
  return template.replace(/\{([^}]+)\}/g, (_placeholder, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(String(value));
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing non-HTTP bases and
 * protocol-relative, absolute or backslash-smuggled paths that would escape
 * the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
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
 * and empty values are dropped; array values become repeated keys.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | readonly string[] | undefined>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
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
