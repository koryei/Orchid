/**
 * URL helpers shared by every SDK method: path template splitting, path
 * parameter encoding, query string assembly and same-origin resolution.
 */

/** Value accepted for one query parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | undefined
  | null;

/** Map of query parameter name to one or more values. */
export type QueryParams = Record<string, QueryValue>;

/** A path template split into its concrete path and its documented fragment keys. */
export type TemplateParts = {
  readonly path: string;
  readonly fragmentKeys: string[];
};

/**
 * Splits an OpenAPI path key such as
 * `/sites/{SiteId}/address#AddressType` into the request path and the keys
 * documented after the `#` separator. Those keys are the parameters that must
 * be supplied for the operation to be well formed.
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
 * Encodes one path parameter and rejects values that could rewrite the request
 * path: traversal sequences, pre-encoded separators and control characters.
 * Separators such as `/` are allowed because ARNs contain them, but they are
 * percent-encoded so they can never change the path structure.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\u0000-\u001f]/.test(raw) || raw.includes("..") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Substitutes `{name}` placeholders in a path template with encoded values. */
export function fillPath(
  template: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Appends query parameters to a path, keeping any existing query string and
 * fragment intact. Array values are expanded into repeated keys; `undefined`
 * and `null` values are dropped.
 */
export function appendQuery(path: string, query: QueryParams): string {
  const hashIndex = path.indexOf("#");
  const fragment = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const pathPart = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  if (pairs.length === 0) {
    return path;
  }
  const separator = pathPart.includes("?") ? "&" : "?";
  return `${pathPart}${separator}${pairs.join("&")}${fragment}`;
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
