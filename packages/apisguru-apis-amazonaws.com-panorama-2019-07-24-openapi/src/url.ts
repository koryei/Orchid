/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host
 * (SSRF guard). Path parameters are percent-encoded so they cannot smuggle
 * CRLF sequences, fragments or query separators.
 */

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Characters that RFC 3986 allows unescaped inside a path segment beyond the
 * unreserved set: sub-delims, colon and at-sign. Restoring them keeps ARNs and
 * package IDs readable while `#`, `?`, `%` and control characters stay encoded.
 */
const SAFE_PATH_CHARS = "!$&'()*+,;=:@";

/**
 * Encodes one path parameter, rejecting traversal segments and backslashes.
 * Forward slashes stay readable because several IDs in this API embed them.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  let encoded = encodeURIComponent(raw);
  for (const char of SAFE_PATH_CHARS) {
    encoded = encoded.split(encodeURIComponent(char)).join(char);
  }
  return encoded.replace(/%2F/gi, "/");
}

/** Substitutes `{name}` placeholders in a path template. */
export function fillPath(
  template: string,
  params?: Record<string, string | number | boolean>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`,
 * `null` and empty values are dropped; arrays repeat the key.
 */
export function appendQuery(path: string, params: Record<string, unknown>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, String(item)]);
      }
    } else {
      entries.push([key, String(value)]);
    }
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
