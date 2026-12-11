/**
 * Origin-locked URL construction for the AWS Server Migration Service SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 */

/** C0 controls, DEL and backslashes: never valid inside a request path. */
const UNSAFE_PATH = /[\u0000-\u001f\u007f\\]/;

/** Percent-decodes `value`, returning it unchanged when it is malformed. */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** True when the path contains a `.` or `..` segment, literal or encoded. */
function hasTraversal(path: string): boolean {
  return path.split(/[?#]/)[0]?.split("/").some((segment) => segment === "." || segment === "..") ?? false;
}

/**
 * Resolves `path` (path + optional query string) against `baseUrl`, refusing
 * protocol-relative, absolute, encoded-slash, traversal or control-character
 * smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || UNSAFE_PATH.test(relative)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const hashAt = relative.indexOf("#");
  const clean = hashAt < 0 ? relative : relative.slice(0, hashAt) || "/";
  const decoded = safeDecode(clean);
  if (decoded.startsWith("//") || UNSAFE_PATH.test(decoded) || hasTraversal(decoded)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${clean}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Expands `{name}` placeholders with URL-encoded values, rejecting values that
 * would smuggle a path separator, a traversal sequence (literal or encoded) or
 * a control character.
 */
export function expandPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    const decoded = safeDecode(raw);
    if (raw.length === 0 || raw.length > 1024 || raw === "." || raw === "..") {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    if (/[/\\]/.test(raw) || /[/\\]/.test(decoded)) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    if (/(^|[\\/])\.\.?([\\/]|$)/.test(decoded)) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    if (/[\u0000-\u001f\u007f]/.test(raw) || /[\u0000-\u001f\u007f]/.test(decoded)) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Query values accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty-string values are dropped.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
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

/**
 * Builds the wire path for an OpenAPI template: the documentation-only
 * fragment is dropped, `{name}` placeholders are expanded and query parameters
 * are appended.
 */
export function buildPath(
  template: string,
  pathParams: Record<string, string | number> = {},
  query: Record<string, QueryValue> = {}
): string {
  const hashAt = template.indexOf("#");
  const pathname = hashAt < 0 ? template : template.slice(0, hashAt) || "/";
  return appendQuery(expandPath(pathname, pathParams), query);
}
