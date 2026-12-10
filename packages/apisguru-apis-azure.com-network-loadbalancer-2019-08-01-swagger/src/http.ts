/**
 * Shared HTTP primitives for the Azure Network LoadBalancer SDK client.
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the Azure Resource Manager surface. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload (Azure resource representation). */
export type JsonObject = { [key: string]: JsonValue };

/** Per-call options shared by every operation. */
export interface RequestOptions {
  /** Client API version overriding the client default. */
  apiVersion?: string;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Statuses worth retrying with exponential backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** First unresolved `{name}` placeholder of a path template, if any. */
function unresolvedParam(path: string): string | null {
  const match = path.match(/\{([^}]+)\}/);
  return match ? match[1] ?? null : null;
}

/** Substitute `{name}` placeholders with URI-encoded path values. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Reject header values containing CR/LF (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Promise-based delay used by the retry loop. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a response body, tolerating empty bodies and error payloads. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Build a same-origin URL, optionally appending query parameters.
 *
 * `path` may be a relative template path or an absolute `nextLink` URL; both
 * are validated against the configured origin so a hostile `nextLink` can
 * never redirect credentials to another host.
 */
export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const missing = unresolvedParam(path);
  if (missing !== null) {
    throw new Error(`Missing path parameter: ${missing}`);
  }
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const absolute = /^https?:\/\//i.test(path);
  const url = absolute ? new URL(path) : new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}
