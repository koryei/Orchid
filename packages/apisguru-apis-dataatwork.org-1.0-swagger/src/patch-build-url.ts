/**
 * URL construction helpers shared by the Open Skills API SDK.
 *
 * Hardened on purpose: protocol allow-listing, origin pinning (SSRF
 * protection), base-path containment (path traversal protection) and
 * deterministic query serialization.
 */

/** Value accepted as a query-string parameter. */
export type QueryParamValue = string | number | boolean | null | undefined;

/**
 * Build a URL for `path` relative to `baseUrl`.
 *
 * Throws when the resolved URL leaves the configured origin or base path, so a
 * hostile identifier can never redirect a request to another host.
 */
export function buildEndpointUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, QueryParamValue>
): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const parsedBase = new URL(base);
  const url = new URL(`${base}${relative}`);

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== parsedBase.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const basePath = parsedBase.pathname.replace(/\/+$/, "");
  if (basePath && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("URL path escapes base path (path traversal blocked)");
  }

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/**
 * Percent-encode a single path parameter, rejecting empty segments and the
 * `.` / `..` traversal tokens.
 */
export function encodePathSegment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded === "." || encoded === "..") {
    throw new Error("Invalid path parameter");
  }
  return encoded;
}
