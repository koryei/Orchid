/**
 * URL helpers built on the Web Standards `URL` class only.
 *
 * OpenAPI path keys in this specification carry a `#x-amz-data-partition`
 * suffix that documents a required header parameter. The fragment is never
 * sent over the wire, so it is stripped before the request is issued while the
 * original path key stays intact in `SDK_ENDPOINTS` and `MCP_TOOLS`.
 */

/** Splits an OpenAPI path key into its wire path and its header fragment. */
export function splitPathFragment(path: string): { pathname: string; fragment: string } {
  const index = path.indexOf("#");
  if (index < 0) {
    return { pathname: path, fragment: "" };
  }
  return { pathname: path.slice(0, index), fragment: path.slice(index + 1) };
}

/** Resolves an API path against a base URL, preserving the path and query. */
export function resolveUrl(baseUrl: string, path: string): URL {
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(path, base);
}
