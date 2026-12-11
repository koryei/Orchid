/**
 * Origin-locked URL construction for the RAM SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard) and can
 * never climb out of the service root with dot segments.
 */

/**
 * Removes the `#...` suffix some OpenAPI paths use to name their parameters.
 * The fragment is never transmitted by `fetch`, so requests are built from the
 * clean path while {@link SDK_ENDPOINTS} keeps the exact documented path.
 */
export function stripFragment(path: string): string {
  const at = path.indexOf("#");
  return at < 0 ? path : path.slice(0, at);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or dot-segment paths that would leave the service root.
 *
 * @throws Error when the resolved URL is not a plain path on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (relative.split("/").includes("..")) {
    throw new Error("Refusing to send a request with a path traversal segment");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.pathname.startsWith("//")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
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
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
