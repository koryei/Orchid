/**
 * Zero-dependency TypeScript SDK for the Internet Archive Wayback Machine API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A single archived capture of a URL. */
export interface Snapshot {
  /** The HTTP status of the URL requested. */
  status?: number;
  /** The timestamp of the snapshot in RFC 3339 format. */
  timestamp?: string;
  /** The URL requested. */
  url?: string;
}

/** One availability answer for a requested URL. */
export interface ArchivedResult {
  snapshot: Snapshot;
  /** The user-supplied tag for use in collation. */
  tag?: string;
  /** The interpreted timestamp requested, in RFC 3339 format. */
  timestamp: string;
  /** The URL requested. */
  url: string;
}

/** Payload returned by the availability API. */
export interface AvailabilityResults {
  results: ArchivedResult[];
}

/** Error payload returned for unexpected failures. */
export interface WaybackError {
  code?: number;
  message?: string;
}

/** A single availability question sent in a POST body. */
export interface AvailabilityRequest {
  /** The direction to find the closest snapshot to the requested timestamp. */
  closest?: "either" | "after" | "before";
  /** A user-supplied tag, used for collation. */
  tag?: string;
  /** Timestamp requested in ISO 8601 format. */
  timestamp?: string;
  /** The URL requested. */
  url: string;
}

/** The direction to search for a snapshot relative to the requested timestamp. */
export type ClosestDirection = "either" | "before" | "after";

/** Query parameters for the GET availability operation. */
export interface AvailabilityQuery {
  /** A single URL to query. */
  url: string;
  /** Timestamp requested in ISO 8601 format. */
  timestamp?: string;
  /** JavaScript callback name for a JSON-P response. */
  callback?: string;
  /** Maximum seconds to wait for the underlying CDX lookup. */
  timeout?: number;
  /** Direction used when matching archived timestamps. */
  closest?: ClosestDirection;
  /** HTTP status codes to filter results by. */
  status_code?: number[];
  /** Arbitrary tag echoed back with each result. */
  tag?: string;
}

/** Body accepted by the POST availability operation. */
export interface AvailabilityBody {
  requests: AvailabilityRequest[];
  /** Timestamp requested in ISO 8601 format, applied to entries without one. */
  timestamp?: string;
  /** JavaScript callback name for a JSON-P response. */
  callback?: string;
  /** Maximum seconds to wait for the underlying CDX lookup. */
  timeout?: number;
  /** Direction used when matching archived timestamps. */
  closest?: ClosestDirection;
  /** HTTP status codes to filter results by. */
  status_code?: number[];
  /** Arbitrary tag echoed back with each result. */
  tag?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/wayback/v1/available", operationId: "getWaybackAvailable" },
  { method: "POST", path: "/wayback/v1/available", operationId: "postWaybackAvailable" },
];

export const DEFAULT_BASE_URL = "https://api.archive.org";

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function buildUrl(baseUrl: string, path: string, query: QueryParams, repeated: Record<string, number[]> = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  for (const [key, values] of Object.entries(repeated)) {
    for (const value of values) {
      url.searchParams.append(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the Wayback availability API.
 *
 * Both operations share the `/wayback/v1/available` resource: GET takes the
 * question as query parameters, POST accepts a JSON, form or CSV body.
 */
export class WaybackClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { query?: QueryParams; repeated?: Record<string, number[]>; body?: unknown } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, opts.query ?? {}, opts.repeated ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Check availability of one URL using query parameters (GET /wayback/v1/available). */
  getAvailable(params: AvailabilityQuery): Promise<AvailabilityResults> {
    return this.request<AvailabilityResults>("GET", "/wayback/v1/available", {
      query: {
        url: params.url,
        timestamp: params.timestamp,
        callback: params.callback,
        timeout: params.timeout,
        closest: params.closest,
        tag: params.tag,
      },
      repeated: params.status_code ? { status_code: params.status_code } : {},
    });
  }

  /** Check availability of many URLs in one request (POST /wayback/v1/available). */
  postAvailable(body: AvailabilityBody): Promise<AvailabilityResults> {
    const flat: Record<string, number[]> = {};
    for (const [key, values] of Object.entries(body)) {
      if (key === "status_code" && Array.isArray(values)) {
        flat.status_code = values;
      }
    }
    return this.request<AvailabilityResults>("POST", "/wayback/v1/available", {
      query: {
        timestamp: body.timestamp,
        callback: body.callback,
        timeout: body.timeout,
        closest: body.closest,
      },
      repeated: flat,
      body: body.requests,
    });
  }
}

export function createClient(options: ClientOptions = {}): WaybackClient {
  return new WaybackClient(options);
}
