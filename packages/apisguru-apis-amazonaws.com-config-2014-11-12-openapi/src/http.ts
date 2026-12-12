/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard).
 */

/** Encoded dots and slashes that decode into a traversal sequence. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Anything that looks like an absolute URL or a scheme-relative authority. */
const ABSOLUTE = /^[A-Za-z][A-Za-z0-9+.-]*:|^\/\//;

/**
 * Refuses paths that try to climb out of the service root.
 *
 * Catches plain `..` segments, their percent-encoded forms (`%2e%2e`, `%2E.`)
 * and encoded slashes or backslashes (`%2f`, `%5c`) that a downstream decoder
 * could turn into a traversal.
 *
 * @throws Error when the path contains a traversal sequence.
 */
export function assertSafePath(path: string): void {
  if (path.includes("\0")) {
    throw new Error("Refusing to send a request path containing a NUL byte");
  }
  if (ENCODED_TRAVERSAL.test(path)) {
    throw new Error("Refusing to send a request path containing an encoded traversal sequence");
  }
  const segments = path.split(/[?#]/, 1)[0]?.split("/") ?? [];
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error("Refusing to send a request path containing a traversal segment");
    }
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing absolute URLs, protocol-relative
 * paths, backslash smuggling and traversal segments that would escape the base
 * origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  assertSafePath(path);
  if (ABSOLUTE.test(path) || path.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
