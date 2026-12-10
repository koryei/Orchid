/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host
 * (SSRF guard) or traverse outside the API surface.
 */

/** Value accepted for a query parameter: scalars or repeated scalars. */
export type QueryValue = string | number | boolean | Array<string | number> | undefined;

/** Query string parameters keyed by parameter name. */
export type QueryParams = Record<string, QueryValue>;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversing paths that would escape the base origin.
 *
 * The path is concatenated verbatim because several operations carry a `#`
 * fragment (for example `/tags/{resourceArn}#tagKeys`), which must stay a
 * fragment instead of being reinterpreted by the URL parser.
 *
 * @throws Error when the path could escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (/^\/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(relative)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const pathname = relative.split(/[?#]/)[0] ?? "";
  for (const segment of pathname.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Refusing to send a request with a traversing path");
    }
  }
  return `${base.origin}${relative}`;
}

/**
 * Substitutes `{name}` placeholders in an OpenAPI path template.
 *
 * @throws Error when a placeholder has no value or the value is unsafe.
 */
export function fillPath(template: string, params: Record<string, string> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (/[\\\r\n]/.test(value) || value === "." || value === "..") {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    return value;
  });
}

/**
 * Appends query parameters to `path`, inserting them before any fragment.
 * `undefined` and empty string values are dropped, arrays become repeated
 * parameters and an empty parameter set leaves the path untouched.
 */
export function appendQuery(path: string, params?: QueryParams): string {
  if (params === undefined) {
    return path;
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
