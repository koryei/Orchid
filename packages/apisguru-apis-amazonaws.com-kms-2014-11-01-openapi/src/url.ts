/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard). Path
 * parameters are additionally screened for traversal and separator smuggling.
 */

/** Longest accepted relative request path, in characters. */
export const MAX_PATH_LENGTH = 2048;

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const ENCODED_SEPARATOR = /%2f|%5c/i;
const DOT_SEGMENT = /(?:^|[./\\])\.\.(?:[./\\]|$)/;
const ABSOLUTE_URL = /^\/+[a-z][a-z0-9+.-]*:\/\//i;

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function decodedForm(value: string): string {
  return decodeOnce(value).replace(/%2f/gi, "/").replace(/%5c/gi, "\\");
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  const decoded = decodedForm(relative);
  if (
    CONTROL_CHARS.test(relative) ||
    relative.length > MAX_PATH_LENGTH ||
    relative.startsWith("//") ||
    relative.includes("\\") ||
    ABSOLUTE_URL.test(relative) ||
    decoded.startsWith("//") ||
    decoded.includes("\\")
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Expands `{name}` placeholders with URL-encoded values, rejecting values that
 * would smuggle a path separator or traversal sequence.
 *
 * A literal `/` is accepted because `encodeURIComponent` escapes it to `%2F`,
 * but an already-encoded separator, a backslash or a dot segment is refused.
 */
export function expandPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw === "." || raw === "..") {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    if (CONTROL_CHARS.test(raw) || raw.length > MAX_PATH_LENGTH) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    const decoded = decodedForm(raw).toLowerCase();
    if (
      ENCODED_SEPARATOR.test(raw) ||
      raw.includes("\\") ||
      decoded.includes("\\") ||
      DOT_SEGMENT.test(decoded)
    ) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped and control characters are refused.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    const text = String(value);
    if (CONTROL_CHARS.test(key) || CONTROL_CHARS.test(text)) {
      throw new Error(`Invalid query parameter: ${key}`);
    }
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
