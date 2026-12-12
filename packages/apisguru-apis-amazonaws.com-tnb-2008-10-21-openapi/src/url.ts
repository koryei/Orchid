/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 */
import { assertSafeKey, assertSafeQueryValue, hasControlChars } from "./safety";

const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";
const ABSOLUTE_PATH = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Decodes a path segment, returning it unchanged when it is not valid escape text. */
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * True when a decoded segment still hides a directory climb.
 *
 * `..%2f..%2fadmin` decodes to `../../admin`, whose parts include `..`, so it
 * is refused even though the raw segment is not a bare dot segment.
 */
function climbsDirectory(decoded: string): boolean {
  if (decoded === "." || decoded === "..") {
    return true;
  }
  return decoded.split(/[\\/]/).some((part) => part === "." || part === "..");
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * Dot segments are refused even when percent-encoded, because the URL parser
 * decodes `%2e%2e` before normalising and would silently climb directories.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (ABSOLUTE_PATH.test(path)) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  if (hasControlChars(relative)) {
    throw new Error("Refusing to send a request with control characters in the path");
  }
  for (const segment of relative.split("/")) {
    const decoded = decodeSegment(segment);
    if (hasControlChars(decoded) || decoded.includes("\\")) {
      throw new Error("Refusing to send a request with an encoded control character");
    }
    if (climbsDirectory(decoded)) {
      throw new Error("Refusing to send a request with a traversal segment");
    }
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values are expanded per item.
 *
 * @throws Error when a parameter name is a prototype-polluting key or a value
 *   carries control characters.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | readonly string[] | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key);
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        const text = String(item);
        assertSafeQueryValue(key, text);
        entries.push([key, text]);
      }
      continue;
    }
    const text = String(value);
    assertSafeQueryValue(key, text);
    entries.push([key, text]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Substitutes `{name}` placeholders in a path template. Every value is
 * percent-encoded so a crafted identifier cannot inject extra path segments.
 *
 * @throws Error when a placeholder has no supplied value, when a value is a
 *   bare dot segment that would climb out of the template's directory, or when
 *   it carries control characters.
 */
export function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter ${match}`);
    }
    if (value === "." || value === "..") {
      throw new Error(`Refusing traversal path parameter ${match}`);
    }
    if (hasControlChars(value)) {
      throw new Error(`Refusing control characters in path parameter ${match}`);
    }
    return encodeURIComponent(value);
  });
}
