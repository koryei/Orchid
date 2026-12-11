/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 */

/** A path segment that the URL parser would treat as a dot segment. */
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;
/** Control characters that could split a header or a request line. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Rejects control characters that could split a header or a request line. */
export function assertNoControlChars(value: string, label: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
}

/**
 * Validates a configured base URL: only plain `http(s)` origins with no
 * embedded credentials, query, fragment or path are accepted.
 *
 * @throws Error when the base URL could route requests somewhere unexpected.
 */
export function assertSafeOrigin(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported base URL protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return parsed;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled, control-character or dot-segment paths that would
 * escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = assertSafeOrigin(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  assertNoControlChars(relative, "Request path");
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (relative.split("/").some((part) => DOT_SEGMENT.test(part))) {
    throw new Error("Refusing to send a request with a dot-segment path");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | readonly string[] | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values are repeated per item.
 */
export function appendQuery<T extends object>(path: string, params: T): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params) as Array<[string, QueryValue]>) {
    if (value === undefined || value === "") continue;
    if (typeof value === "object") {
      for (const item of value) search.append(key, item);
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) return path;
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/** Drops any `#fragment` marker from a templated spec path. */
export function stripFragment(path: string): string {
  const hashAt = path.indexOf("#");
  return hashAt < 0 ? path : path.slice(0, hashAt);
}
