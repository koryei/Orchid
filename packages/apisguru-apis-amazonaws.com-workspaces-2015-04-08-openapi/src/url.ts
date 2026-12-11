/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard).
 */

const ALLOWED_PROTOCOLS: readonly string[] = ["http:", "https:"];

/**
 * Parses and validates the base URL: only http(s) is accepted, embedded
 * credentials are refused (they would be sent to the service) and the origin
 * must be a real host.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  const base = new URL(baseUrl);
  if (!ALLOWED_PROTOCOLS.includes(base.protocol)) {
    throw new Error(`Refusing to send a request to a foreign origin: unsupported protocol ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing to send a request to a foreign origin: credentials in base URL");
  }
  if (base.hostname === "") {
    throw new Error("Refusing to send a request to a foreign origin: missing host");
  }
  return base;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = assertSafeBaseUrl(baseUrl);
  if (/[\0\r\n]/.test(path) || /%0[0-9a-f]|%5c/i.test(path)) {
    throw new Error("Refusing to send a request to a foreign origin: control characters in path");
  }
  const url = new URL(path.startsWith("/") ? path : `/${path}`, base);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.hostname !== base.hostname) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
