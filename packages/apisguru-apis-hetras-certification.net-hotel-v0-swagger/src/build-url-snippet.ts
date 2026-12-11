/**
 * URL building helpers shared by the SDK client.
 *
 * Endpoint paths must stay relative to the configured API origin: a path
 * carrying its own scheme (`https://evil.test/x`) or starting with a network
 * path reference (`//evil.test/x`) would otherwise be resolved by `URL`
 * against the base and silently escape the origin.
 */
import { assertSafeQueryKey, MAX_PARAM_LENGTH } from "./security";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Throws when `path` is absolute or a protocol-relative (network path) reference. */
export function assertRelativePath(path: string): void {
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(path) || path.startsWith("//")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("Control character in request path");
  }
}

/** Append query parameters, skipping empty values and joining arrays with commas. */
export function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(query)) {
    assertSafeQueryKey(key);
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const serialized = typeof value === "object" ? value.join(",") : String(value);
    if (serialized.length > MAX_PARAM_LENGTH) {
      throw new Error(`Query parameter "${key}" exceeds ${MAX_PARAM_LENGTH} characters`);
    }
    if (typeof value === "object") {
      if (value.length === 0) {
        continue;
      }
      url.searchParams.set(key, serialized);
    } else {
      url.searchParams.set(key, serialized);
    }
  }
}

/** Resolve `path` against `baseUrl`, enforcing http(s) and origin pinning. */
export function buildEndpointUrl(
  baseUrl: string,
  path: string,
  query?: Readonly<Record<string, QueryValue>>
): URL {
  assertRelativePath(path);
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  appendQuery(url, query ?? {});
  return url;
}
