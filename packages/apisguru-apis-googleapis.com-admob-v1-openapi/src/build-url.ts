/**
 * Resolves a path against the configured base URL, rejecting anything that
 * could escape the configured origin (SSRF / path traversal).
 *
 * Checks run on the raw input before `URL` normalization, so `..` segments and
 * protocol-relative paths cannot be silently collapsed away.
 */
export function buildUrl(baseUrl: string, pathWithQuery: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (/[\r\n]/.test(pathWithQuery)) {
    throw new Error("Path must not contain CR or LF");
  }
  const relative = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  if (relative.startsWith("//")) {
    throw new Error(`Protocol-relative path is not allowed: ${pathWithQuery}`);
  }
  const pathOnly = relative.split(/[?#]/)[0] ?? "";
  for (const segment of pathOnly.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Unsafe path segment in ${pathWithQuery}`);
    }
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  return url.toString();
}
