/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard), and
 * traversal or encoding tricks are rejected before a URL is built.
 */

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const ENCODED_SEPARATOR_OR_DOT_RE = /%(?:2e|2f|5c|00|0d|0a)/i;
const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/**
 * Rejects paths carrying control characters, encoded separators/dot segments,
 * backslashes or literal `.`/`..` segments.
 *
 * @throws Error when the path could escape or corrupt the request target.
 */
function assertSafePath(path: string): void {
  if (CONTROL_CHAR_RE.test(path)) {
    throw new Error("Refusing to send a request with control characters in the path");
  }
  if (path.includes("\\")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  if (ENCODED_SEPARATOR_OR_DOT_RE.test(path)) {
    throw new Error("Refusing to send a request with an encoded path separator or dot segment");
  }
  const head = path.split("#")[0] ?? "";
  const pathname = head.split("?")[0] ?? "";
  for (const segment of pathname.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Refusing to send a request with a path traversal segment");
    }
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the path is unsafe or the resolved URL is not on the base
 * origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  assertSafePath(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}
