/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard), and a path
 * carrying a literal, encoded or double-encoded dot segment is refused before
 * the URL parser can normalise it away. Query values are always handed to
 * `URLSearchParams`, which percent-encodes CR, LF and every other reserved
 * character so a value can never split the request line.
 */
import {
  appendQuery as coreAppendQuery,
  isUnsafePathSegment,
  resolveSameOrigin as coreResolveSameOrigin,
} from "@factory/core";

/** Keys that could rewrite an object prototype if they were merged. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversal-bearing paths that would escape the base
 * origin.
 *
 * @throws Error when the path is hostile or resolves to a foreign origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const relative = path.startsWith("/") ? path : `/${path}`;
  const queryAt = relative.indexOf("?");
  const pathOnly = queryAt < 0 ? relative : relative.slice(0, queryAt);
  const originShaped = pathOnly.startsWith("//") || pathOnly.includes("\\");
  if (!originShaped && isUnsafePathSegment(pathOnly)) {
    throw new Error("Refusing to send a request with a traversal-bearing path");
  }
  return coreResolveSameOrigin(baseUrl, relative);
}

/**
 * Appends query parameters to `path`, dropping `undefined`/empty values and
 * any key that could pollute a prototype.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const safe: Record<string, string | number | boolean | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    safe[key] = value;
  }
  return coreAppendQuery(path, safe);
}
