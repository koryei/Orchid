/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host
 * (SSRF guard) or climb the path with `..` segments.
 */

/** Values substituted into `{placeholder}` path segments. */
export interface PathParams {
  [key: string]: string | number | boolean | undefined;
}

/** Values appended to the query string; `undefined` and empty values are dropped. */
export interface QueryParams {
  [key: string]: string | number | boolean | undefined;
}

/**
 * Encodes one path parameter as a single URL segment.
 *
 * @throws Error for traversal sequences, backslashes or CRLF injection attempts.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function assertSameOrigin(base: URL, url: URL): void {
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
}

/** Resolves a static `path` against `baseUrl`, keeping the base origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  assertSameOrigin(base, url);
  return url.toString();
}

/**
 * Builds a request URL from a `{placeholder}` path template, substituting path
 * parameters, appending defined query parameters and preserving an optional
 * trailing `#fragment` declared by the OpenAPI path.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  const hashAt = pathTemplate.indexOf("#");
  const rawPath = hashAt < 0 ? pathTemplate : pathTemplate.slice(0, hashAt);
  const fragment = hashAt < 0 ? "" : pathTemplate.slice(hashAt + 1);

  const filled = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });

  const relative = filled.startsWith("/") ? filled : `/${filled}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }

  const url = new URL(`${base.origin}${relative}`);
  assertSameOrigin(base, url);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === "") {
      continue;
    }
    url.searchParams.append(key, String(value));
  }
  if (fragment.length > 0) {
    url.hash = fragment;
  }
  return url.toString();
}
