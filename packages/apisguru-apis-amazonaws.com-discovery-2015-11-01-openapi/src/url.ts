/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard).
 */

/** Thrown for any path that tries to escape the configured origin. */
function refuse(): never {
  throw new Error("Refusing to send a request to a foreign origin");
}

/**
 * Percent-decodes `value` repeatedly so double-encoded traversal and separator
 * smuggling (`%252e%252e`, `%2f`, `%5c`) is visible to the checks below.
 */
function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or control-character paths that would escape the base
 * origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (/[\u0000-\u001f\u007f]/.test(relative)) {
    refuse();
  }
  const decoded = fullyDecode(relative);
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    decoded.includes("\\") ||
    decoded.startsWith("//") ||
    /^\/\/|^\/%2f/i.test(decoded) ||
    /^[a-z][a-z0-9+.-]*:/i.test(decoded.slice(1))
  ) {
    refuse();
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    refuse();
  }
  return url.toString();
}
