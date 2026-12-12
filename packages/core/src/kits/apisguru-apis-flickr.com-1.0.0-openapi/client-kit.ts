/**
 * Request plumbing shared by the Flickr SDK client: same-origin URL building
 * with SSRF and traversal guards, and the retrying JSON request loop.
 */

import { assertSafeRequestPath, safeQueryEntries, sanitizeHeaderName, sanitizeHeaderValue } from "./guards";
import { isFormData, parseBody, withRetries, type FetchLike, type RetryConfig } from "./transport";
import type { QueryValue, RequestOptions } from "./types";

/** Root of the Flickr API, as declared by the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://api.flickr.com/services";

/** Protocols the client is willing to talk to. */
export const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set<string>(["https:", "http:"]);

/** Everything the request loop needs from a client instance. */
export interface FlickrTransportConfig extends RetryConfig {
  readonly baseUrl: string;
  readonly apiKey?: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
}

/**
 * Build a same-origin URL for a known endpoint path. The path may embed its
 * own query string (Flickr styles REST calls as `/rest?method=...`).
 *
 * Hardened against SSRF (origin pinning, protocol allow-list, credential and
 * fragment rejection), path traversal (encoded or plain, via URL
 * normalisation inside the pinned origin) and prototype pollution (only own
 * enumerable query keys are copied).
 */
export function buildFlickrUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const base = new URL(trimmed);
  if (!ALLOWED_PROTOCOLS.has(base.protocol)) {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Credentials in base URL are rejected");
  }
  assertSafeRequestPath(path);
  const relative = path.startsWith("/") ? path : `/${path}`;
  const marker = relative.indexOf("?");
  const rawPath = marker < 0 ? relative : relative.slice(0, marker);
  const rawQuery = marker < 0 ? "" : relative.slice(marker + 1);
  const url = new URL(`${trimmed}${rawPath}`);
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Credentials in request URL are rejected");
  }
  url.hash = "";
  if (rawQuery.length > 0) {
    for (const [key, value] of new URLSearchParams(rawQuery)) {
      url.searchParams.append(key, value);
    }
  }
  for (const [key, value] of safeQueryEntries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Header set for one attempt: configured headers plus a JSON accept. */
function attemptHeaders(cfg: FlickrTransportConfig, body: BodyInit | undefined): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(cfg.headers)) {
    headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
  }
  headers.set("Accept", "application/json");
  if (body !== undefined && !isFormData(body)) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

/** Performs one JSON request with bounded retries. */
export async function requestFlickr<T>(
  cfg: FlickrTransportConfig,
  method: string,
  path: string,
  query: Record<string, QueryValue>,
  options: RequestOptions,
  body?: BodyInit
): Promise<T> {
  const url = buildFlickrUrl(cfg.baseUrl, path, query);
  const headers = attemptHeaders(cfg, body);
  return withRetries<T>(
    cfg,
    { method, url: url.toString(), path, headers, body, signal: options.signal },
    async (controller) => {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        init.body = body;
      }
      const response = await cfg.fetchFn(url, init);
      const text = await response.text();
      return { response, parsed: parseBody(text, response.ok) };
    }
  );
}

/** Fetch implementation used when the caller does not inject one. */
export const defaultFetch: FetchLike = (input, init) => globalThis.fetch(input, init);
