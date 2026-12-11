/**
 * Base URL normalization for Azure Resource Manager endpoints.
 *
 * A configured base URL may carry a path prefix, a query string or a fragment.
 * Only the origin and path prefix are meaningful for request building: a
 * leftover query string or `#fragment` would otherwise be silently merged into
 * every request URL, and a trailing slash would produce doubled separators.
 */

/**
 * Normalizes a base URL to `origin + path prefix` with no trailing slash.
 *
 * @throws when the URL is not a valid absolute `http:`/`https:` URL.
 */
export function normalizeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error(`Invalid base URL: ${baseUrl}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Base URL must use http or https, received: ${parsed.protocol}`);
  }
  parsed.search = "";
  parsed.hash = "";
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
}
