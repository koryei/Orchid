/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard).
 */
import { assertSafePath } from "./security";

const FOREIGN = "Refusing to send a request to a foreign origin";

/** Matches an absolute URI such as `https://host`, `file:///etc` or `javascript:`. */
const ABSOLUTE_URI = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled, traversal and control-character paths that would escape
 * the base origin.
 *
 * @throws Error when the path is hostile or the resolved URL leaves the origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (ABSOLUTE_URI.test(path)) {
    throw new Error(FOREIGN);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN);
  }
  try {
    assertSafePath(relative);
  } catch (error) {
    throw new Error(`${FOREIGN}: ${(error as Error).message}`);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN);
  }
  return url.toString();
}
