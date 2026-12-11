/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a request to a foreign host (SSRF guard).
 */
import {
  assertSafeBaseUrl,
  assertSafeQueryValue,
  assertSafeRelativePath,
  hasControlCharacters,
} from "./security";

/**
 * Refuses parent-directory segments, including percent-encoded ones such as
 * `%2e%2e` and `%2e%2e%2f`.
 *
 * @throws Error when the path contains a traversal sequence.
 */
function assertNoTraversal(path: string): void {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new Error("Refusing malformed percent-encoding in path");
  }
  if (decoded.includes("..")) {
    throw new Error("Refusing path traversal sequence in path");
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled, traversal or control-character paths that would escape
 * the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const origin = assertSafeBaseUrl(baseUrl);
  const base = new URL(origin);
  const relative = path.startsWith("/") ? path : `/${path}`;
  assertSafeRelativePath(relative);
  assertNoTraversal(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; every value is validated and percent-encoded.
 *
 * @throws Error when a parameter name or value carries an injection payload.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (hasControlCharacters(key)) {
      throw new Error("Refusing query parameter name containing control characters");
    }
    entries.push([key, assertSafeQueryValue(key, String(value))]);
  }
  if (entries.length === 0) {
    return path;
  }
  const query = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${query}${tail}`;
}
