/**
 * Origin-locked URL construction and header hygiene shared by every SDK call.
 *
 * Requests are built from a configured base origin so a hostile path value can
 * never redirect a signed request to a foreign host (SSRF guard).
 */

/** Value accepted for one templated path parameter. */
export type PathParamValue = string | number | boolean;

/** Map of path-parameter name to value. */
export type PathParams = Record<string, PathParamValue>;

/** Value accepted for one query parameter; arrays repeat the key. */
export type QueryValue = string | number | boolean | string[] | number[];

/** Map of query-parameter name to value. */
export type QueryParams = Record<string, QueryValue | undefined>;

/**
 * Returns the wire path of an OpenAPI path template.
 *
 * The AWS-to-OpenAPI converter appends selectors such as `#tagKeys` to mark
 * query parameters, which are not part of the request path.
 */
export function wirePath(pathTemplate: string): string {
  const hashAt = pathTemplate.indexOf("#");
  return hashAt < 0 ? pathTemplate : pathTemplate.slice(0, hashAt);
}

/**
 * Substitutes `{name}` placeholders with percent-encoded values.
 *
 * @throws Error when a placeholder has no value or a value tries to escape the
 * path segment through a traversal sequence.
 */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw.includes("\\") || raw.includes("..")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Builds an absolute request URL locked to the origin of `baseUrl`, with query
 * parameters appended (array values repeated, `undefined` dropped).
 *
 * @throws Error when the base URL is not http(s) or the path escapes the origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: PathParams = {},
  query: QueryParams = {}
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const path = fillPath(wirePath(pathTemplate), pathParams);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * Rejects header values containing CR or LF so a value can never inject an
 * extra header line.
 *
 * @throws Error when the value contains a CRLF sequence.
 */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}
