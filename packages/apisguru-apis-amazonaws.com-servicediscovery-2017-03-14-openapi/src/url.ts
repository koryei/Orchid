/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard).
 */
import { UnsafeRequestError, isUnsafePath } from "./sanitize";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversal paths that would escape the base origin.
 *
 * @throws UnsafeRequestError when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new UnsafeRequestError("Refusing a non-HTTP base URL");
  }
  if (isUnsafePath(path)) {
    throw new UnsafeRequestError("Refusing a path that escapes to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new UnsafeRequestError("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new UnsafeRequestError("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
