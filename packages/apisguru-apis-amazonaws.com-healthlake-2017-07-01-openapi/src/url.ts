/**
 * Origin-locked URL construction for the HealthLake SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 */

/**
 * Resolves `path` (path + optional query string) against `baseUrl`, refusing
 * protocol-relative, absolute or backslash-smuggled paths that would escape
 * the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (relative.includes("#")) {
    throw new Error("Path passed to resolveSameOrigin must not contain a fragment");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** A request path split into its URL path and its trailing `X-Amz-Target` value. */
export interface RequestTarget {
  readonly pathname: string;
  readonly target: string | undefined;
}

/**
 * Splits an OpenAPI path such as `/#X-Amz-Target=HealthLake.TagResource` into
 * the URL pathname (`/`) and the AWS JSON protocol target
 * (`HealthLake.TagResource`), which travels as a header instead of a path
 * segment.
 */
export function splitTarget(path: string): RequestTarget {
  const hashAt = path.indexOf("#");
  if (hashAt < 0) {
    return { pathname: path, target: undefined };
  }
  const pathname = path.slice(0, hashAt) || "/";
  const fragment = path.slice(hashAt + 1);
  const eq = fragment.indexOf("=");
  const raw = eq < 0 ? fragment : fragment.slice(eq + 1);
  return { pathname, target: raw.length > 0 ? raw : undefined };
}

/**
 * Expands `{name}` placeholders with URL-encoded values, rejecting values that
 * would smuggle a path separator or traversal sequence.
 */
export function expandPath(
  template: string,
  params: Record<string, string | number>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw === "." || raw === "..") {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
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
