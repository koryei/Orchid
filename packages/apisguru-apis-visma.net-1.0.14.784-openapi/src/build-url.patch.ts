/**
 * Same-origin URL construction shared by the SDK client.
 *
 * The base URL is fixed by the caller, and every endpoint path must stay a
 * relative path on that origin: absolute URLs, protocol-relative URLs and
 * embedded credentials are all refused (SSRF / origin override defence).
 */

import { assertSafeKey, sanitizeHeaderValue } from "./security";
import type { QueryValue } from "./types";

/** True when a path tries to specify its own scheme or authority. */
function isAbsolute(path: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//") || path.startsWith("\\\\");
}

/** Build a same-origin URL for a known endpoint path and query. */
export function buildSameOriginUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  if (isAbsolute(path)) {
    throw new Error("Absolute URL not allowed (SSRF blocked)");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${baseUrl}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(baseUrl).origin || url.username !== "" || url.password !== "") {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    assertSafeKey(key);
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, sanitizeHeaderValue(String(item)));
      }
    } else {
      url.searchParams.set(key, sanitizeHeaderValue(String(value)));
    }
  }
  return url;
}
