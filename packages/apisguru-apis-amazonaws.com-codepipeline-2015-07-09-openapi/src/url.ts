/**
 * Origin-locked URL construction and path-parameter sanitising for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard), and every
 * caller-supplied path segment is decoded and screened for traversal before
 * it is encoded again.
 */

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|00|0d|0a)/i;
const EMBEDDED_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;

/** Returns the path portion of `path`, without its query string or fragment. */
function pathHead(path: string): string {
  const hashAt = path.indexOf("#");
  const withoutHash = hashAt < 0 ? path : path.slice(0, hashAt);
  const queryAt = withoutHash.indexOf("?");
  return queryAt < 0 ? withoutHash : withoutHash.slice(0, queryAt);
}

/** Decodes percent-encoding up to three times, rejecting malformed input. */
function fullyDecode(value: string): string {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Rejected path containing malformed percent-encoding");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  return decoded;
}

/**
 * Refuses paths that could escape the configured origin or traverse upwards:
 * protocol-relative paths, embedded schemes, backslashes, control characters,
 * encoded slashes and any `..` segment (also when double-encoded).
 *
 * @throws Error when the path is unsafe.
 */
export function assertSafePath(path: string): void {
  const head = pathHead(path);
  if (CONTROL_CHARACTERS.test(head)) {
    throw new Error("Refusing to send a request with control characters in the path");
  }
  if (head.startsWith("//") || head.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (EMBEDDED_SCHEME.test(head) || EMBEDDED_SCHEME.test(head.replace(/^\/+/, ""))) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (ENCODED_TRAVERSAL.test(head)) {
    throw new Error("Refusing to send a request with encoded path traversal");
  }
  const decoded = fullyDecode(head);
  if (decoded.startsWith("//") || decoded.includes("\\") || decoded.split("/").includes("..")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversal paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  assertSafePath(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Validates and encodes one caller-supplied path parameter.
 *
 * @throws Error when the value hides traversal, encoded separators or
 * control characters.
 */
export function sanitizePathSegment(value: string): string {
  const raw = String(value);
  if (CONTROL_CHARACTERS.test(raw)) {
    throw new Error("Rejected path parameter containing control characters");
  }
  if (ENCODED_TRAVERSAL.test(raw)) {
    throw new Error("Rejected path parameter containing encoded traversal");
  }
  const decoded = fullyDecode(raw);
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error("Rejected path parameter containing a traversal sequence");
  }
  return encodeURIComponent(raw);
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped and every value is percent-encoded.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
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
