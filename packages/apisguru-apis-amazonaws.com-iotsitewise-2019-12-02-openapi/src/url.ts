/**
 * URL helpers shared by every SDK method of the IoT SiteWise SDK: template
 * splitting, path parameter encoding, query assembly and same-origin
 * resolution.
 */

/** Value accepted for one query parameter. */
export type QueryValue = unknown;

/** Map of query parameter name to one or more values. */
export type QueryParams = Record<string, QueryValue>;

/** A path template split into its concrete path and its documented keys. */
export interface TemplateParts {
  readonly path: string;
  readonly fragmentKeys: string[];
}

/** Scalar usable inside a URL path segment. */
export type PathParamValue = string | number | boolean;

/**
 * Splits an OpenAPI path key such as `/dashboards#projectId` into the request
 * path and the parameter names documented after the `#` separator. AWS models
 * query-string parameters this way when they are required for a route.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashIndex = template.indexOf("#");
  if (hashIndex < 0) {
    return { path: template, fragmentKeys: [] };
  }
  const path = template.slice(0, hashIndex);
  const fragmentKeys = template
    .slice(hashIndex + 1)
    .split("&")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  return { path, fragmentKeys };
}

/**
 * Encodes one path parameter, rejecting empty values, traversal sequences,
 * separators and control characters that could rewrite the request path.
 */
export function encodePathParam(value: PathParamValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /[\r\n\u0000-\u001f]/.test(raw) ||
    /%2e|%2f|%5c/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Narrows an unknown value to a scalar usable as a path parameter. */
export function asPathParam(value: unknown): PathParamValue | undefined {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

/** Substitutes `{name}` placeholders in a path template with encoded values. */
export function fillPath(
  template: string,
  params: Record<string, PathParamValue | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/** Returns the `{name}` placeholders declared by a path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Appends query parameters to a path. Array values are expanded into repeated
 * keys; `undefined` and `null` values are dropped.
 */
export function appendQuery(path: string, query: QueryParams): string {
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    const values: unknown[] = Array.isArray(value) ? value : [value];
    for (const item of values) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  if (pairs.length === 0) {
    return path;
  }
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${pairs.join("&")}`;
}

/**
 * Builds a request URL from a base URL, a path template and a flat parameter
 * map: path placeholders are consumed from the map, every remaining entry
 * becomes a query parameter.
 */
export function buildUrl(baseUrl: string, template: string, params: QueryParams = {}): string {
  const parts = splitTemplate(template);
  const names = pathParamNames(parts.path);
  const pathParams: Record<string, PathParamValue | undefined> = {};
  for (const name of names) {
    pathParams[name] = asPathParam(params[name]);
  }
  for (const key of parts.fragmentKeys) {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required query parameter: ${key}`);
    }
  }
  const remaining: QueryParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (!names.includes(key)) {
      remaining[key] = value;
    }
  }
  const concrete = fillPath(parts.path, pathParams);
  return resolveSameOrigin(baseUrl, appendQuery(concrete, remaining));
}

/**
 * Resolves a relative request path against the configured base URL and refuses
 * anything that would escape to a foreign origin (protocol-relative or
 * backslash-prefixed paths).
 */
export function resolveSameOrigin(baseUrl: string, relative: string): string {
  const base = new URL(baseUrl);
  const resolved = new URL(relative, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`Refusing to resolve foreign origin: ${relative}`);
  }
  return resolved.toString();
}
