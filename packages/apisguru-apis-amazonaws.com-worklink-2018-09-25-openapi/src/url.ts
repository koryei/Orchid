/**
 * Path templating and origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * or path parameter can never redirect a request to a foreign host (SSRF
 * guard), and dot-segment traversal is refused before the URL is normalized.
 */
import { UnsafeInputError } from "./security";

/** Matches `.` or `..` path segments, including percent-encoded dot segments. */
const DOT_SEGMENT = /(^|\/)(?:\.|%2e){1,2}(?:\/|$)/i;
/** Matches an absolute URI with a scheme, e.g. `https://host` or `file:`. */
const ABSOLUTE_URI = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/**
 * Substitutes `{name}` placeholders of an OpenAPI path template with
 * percent-encoded parameter values.
 *
 * @throws Error when a placeholder has no supplied value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Decodes one path segment and refuses traversal payloads hidden behind
 * percent-encoding (for example `%2e%2e%2f` or `..%5c`).
 */
function assertTraversalFree(segment: string): void {
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    throw new UnsafeInputError("Refusing malformed percent-encoding in request path");
  }
  if (decoded === "." || decoded === ".." || decoded.includes("..") || decoded.includes("\\")) {
    throw new UnsafeInputError("Refusing path traversal in request path");
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing absolute URIs,
 * protocol-relative paths, backslash-smuggled paths or dot segments that
 * would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (ABSOLUTE_URI.test(path)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const withoutFragment = relative.split("#")[0] ?? "";
  const withoutQuery = withoutFragment.split("?")[0] ?? "";
  if (DOT_SEGMENT.test(withoutQuery)) {
    throw new UnsafeInputError("Refusing path traversal in request path");
  }
  for (const segment of withoutQuery.split("/")) {
    assertTraversalFree(segment);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  for (const segment of url.pathname.split("/")) {
    assertTraversalFree(segment);
  }
  return url.toString();
}
