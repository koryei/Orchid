/**
 * Request URL construction for the Azure Network management API.
 *
 * Every network call goes through {@link buildRequestUrl}, which pins the
 * request to the configured origin so a hostile template or base URL can never
 * redirect traffic elsewhere (SSRF), and validates every query parameter.
 */
import { fillPath } from "./paths";
import { sanitizeQueryKey, sanitizeQueryValue } from "./security";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Remove a single trailing slash so paths can be appended unambiguously. */
export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

/**
 * Build a request URL from a base URL, an endpoint template and parameters.
 *
 * @throws when a path placeholder is missing, the protocol is not http(s), the
 * resolved origin differs from the base origin, or a query parameter is hostile.
 */
export function buildRequestUrl(
  baseUrl: string,
  template: string,
  pathParams: Record<string, string>,
  query: Record<string, QueryValue> = {}
): URL {
  const filled = fillPath(template, pathParams);
  const base = normalizeBaseUrl(baseUrl);
  const relative = filled.startsWith("/") ? filled : `/${filled}`;
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(String(value)));
    }
  }
  return url;
}
