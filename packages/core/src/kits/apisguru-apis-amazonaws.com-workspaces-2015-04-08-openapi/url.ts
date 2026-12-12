/**
 * Origin-locked URL construction for the SDK, so a hostile path can never
 * redirect a signed request to a foreign host (SSRF guard).
 */

const ALLOWED_PROTOCOLS: readonly string[] = ["http:", "https:"];

/** Parses and validates the base URL. */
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

/** Resolves `path` against `baseUrl`, refusing anything that escapes its origin. */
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
