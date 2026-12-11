/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard).
 */

/** Encoded separators a path-traversal attempt hides behind. */
const ENCODED_SEPARATORS = /%(?:2e|2f|5c|00)/i;

/** Control characters, including CR/LF used for header/request splitting. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Rejects a path that could escape its origin or smuggle a second request:
 * protocol-relative prefixes, backslashes, encoded dots/slashes, `..`
 * segments and control characters.
 *
 * @throws Error when the path is hostile.
 */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Refusing to send a request with control characters in the path");
  }
  if (path.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const stripped = path.startsWith("/") ? path.slice(1) : path;
  if (stripped.startsWith("/")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (ENCODED_SEPARATORS.test(path)) {
    throw new Error("Refusing to send a request with encoded path separators");
  }
  for (const segment of path.split(/[/?#]/)) {
    if (segment === ".." || segment === ".") {
      throw new Error("Refusing to send a request with path traversal segments");
    }
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing to use a base URL that embeds credentials");
  }
  assertSafePath(path);
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
