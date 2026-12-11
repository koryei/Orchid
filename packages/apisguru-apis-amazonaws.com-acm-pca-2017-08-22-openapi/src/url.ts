/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a signed request to a foreign host (SSRF guard).
 */
import { assertSafePath } from "./safety";

const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  assertSafePath(path);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}
