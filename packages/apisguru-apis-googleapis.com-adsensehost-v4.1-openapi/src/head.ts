/**
 * Request-head primitives for the AdSense Host SDK.
 *
 * Header values are validated when a client is configured, and default headers
 * are held as a flat record so every request can reuse them without rebuilding
 * the configuration.
 */

/** Header name/value pairs. */
export interface HeaderMap {
  readonly [key: string]: string;
}

const UNSAFE_CHARS = /[\r\n\0]/;

/** Reject CRLF / NUL injection in a header value. */
export function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

/** Build the flat header record used by every request of a client. */
export function defaultHeaderList(config: {
  readonly headers?: HeaderMap;
  readonly apiKey?: string;
  readonly token?: string;
}): HeaderMap {
  const headers: { [key: string]: string } = { Accept: "application/json" };
  for (const [key, value] of Object.entries(config.headers ?? {})) {
    headers[key] = assertSafeHeader(key, value);
  }
  if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
  if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
  return headers;
}

/** Merge operation-scoped header overrides onto a client's defaults. */
export function mergeHeaders(base: HeaderMap, overrides?: HeaderMap): Headers {
  const headers = new Headers(base);
  if (overrides === undefined) return headers;
  for (const [key, value] of Object.entries(overrides)) {
    headers.set(key, assertSafeHeader(key, value));
  }
  return headers;
}
