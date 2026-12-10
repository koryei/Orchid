/**
 * Zero-dependency TypeScript SDK for the Portfolio Optimizer Web API.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI specification is exposed
 * through the generic `call` method driven by `SDK_ENDPOINTS`.
 */

import { ENDPOINT_BY_OPERATION_ID, ENDPOINTS, type EndpointPath } from "./endpoints.js";

/** Default server URL, as declared in the `servers` section of the spec. */
export const DEFAULT_BASE_URL = "https://api.portfoliooptimizer.io/v1";

/** Secondary server URL (EU West 1), as declared in the spec. */
export const EU_WEST_1_BASE_URL = "https://eu-west-1.api.portfoliooptimizer.io/v1";

/** HTTP method used by every operation of this API. */
export const SDK_HTTP_METHOD = "POST";

/** One entry of the SDK endpoint manifest. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Manifest of every (method, path, operationId) triple declared by the
 * OpenAPI specification.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

/** Per-call overrides. */
export interface RequestOptions {
  /** Extra headers merged on top of the client headers. */
  readonly headers?: Record<string, string>;
  /** Caller supplied cancellation signal. */
  readonly signal?: AbortSignal;
  /** Timeout in milliseconds for this call, overriding the client default. */
  readonly timeoutMs?: number;
}

/** Client configuration. */
export interface ClientOptions {
  /** Base URL of the API, defaults to `DEFAULT_BASE_URL`. */
  readonly baseUrl?: string;
  /** Optional API key, sent in the `X-API-Key` header. */
  readonly apiKey?: string;
  /** Custom `fetch` implementation, defaults to `globalThis.fetch`. */
  readonly fetch?: typeof globalThis.fetch;
  /** Default headers sent with every request. */
  readonly headers?: Record<string, string>;
  /** Request timeout in milliseconds, defaults to 30000. */
  readonly timeoutMs?: number;
  /** Maximum number of retries for retryable failures, defaults to 2. */
  readonly maxRetries?: number;
  /** Base delay in milliseconds used by the exponential backoff, defaults to 50. */
  readonly baseDelayMs?: number;
  /** Upper bound of a single backoff delay in milliseconds, defaults to 2000. */
  readonly maxRetryDelayMs?: number;
  /** Multiplier applied to the base delay at each attempt, defaults to 2. */
  readonly backoffFactor?: number;
  /** HTTP status codes considered retryable, defaults to 408/429/500/502/503/504. */
  readonly retryableStatuses?: readonly number[];
}

/** Error thrown for every non successful HTTP response. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryable: boolean;

  constructor(message: string, status: number, body: unknown, retryable = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryable = retryable;
  }
}

/** Keys that are rejected when serializing a request body. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 50;
const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;
const DEFAULT_BACKOFF_FACTOR = 2;
const DEFAULT_RETRYABLE_STATUSES: readonly number[] = [408, 429, 500, 502, 503, 504];
const ABSOLUTE_URL_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid header value: CR/LF characters are not allowed");
  }
  return value;
}

function sanitizeHeaders(headers: Record<string, string>): Headers {
  const result = new Headers();
  for (const [name, value] of Object.entries(headers)) {
    result.set(sanitizeHeaderValue(name), sanitizeHeaderValue(value));
  }
  return result;
}

/**
 * Serializes a request body while guarding against prototype pollution and
 * against values that JSON cannot represent.
 */
export function serializeBody(body: unknown): string | undefined {
  if (body === undefined) return undefined;
  const seen = new Set<object>();
  return JSON.stringify(body, (key, value: unknown) => {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden property in request body: ${key}`);
    }
    if (typeof value === "object" && value !== null) {
      if (seen.has(value)) {
        throw new Error("Circular reference in request body");
      }
      seen.add(value);
    }
    if (typeof value === "function" || typeof value === "symbol") return undefined;
    return value;
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    throw new ApiError(`Malformed JSON response (${status}): ${reason}`, status, text);
  }
}

function retryAfterMs(headerValue: string | null): number | undefined {
  if (headerValue === null || headerValue.trim().length === 0) return undefined;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Number.isNaN(Date.parse(headerValue)) ? Number.NaN : Date.parse(headerValue);
  if (Number.isFinite(date)) {
    const delta = date - Date.now();
    return delta > 0 ? delta : 0;
  }
  return undefined;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Portfolio Optimizer API client.
 *
 * All 94 operations of the specification are available; see `SDK_ENDPOINTS`
 * for the manifest and `call` for the generic entry point.
 */
export class PortfolioOptimizerClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly backoffFactor: number;
  private readonly retryableStatuses: readonly number[];

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.backoffFactor = options.backoffFactor ?? DEFAULT_BACKOFF_FACTOR;
    this.retryableStatuses = options.retryableStatuses ?? DEFAULT_RETRYABLE_STATUSES;
  }

  /** Builds the absolute URL of an endpoint, refusing any origin change. */
  resolveUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (ABSOLUTE_URL_PATTERN.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  /**
   * Generic entry point: invokes an operation by its `operationId`, as
   * declared in `SDK_ENDPOINTS`.
   */
  async call<T = unknown>(
    operationId: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    const endpoint = ENDPOINT_BY_OPERATION_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, body, options);
  }

  /** Invokes an operation by its specification path. */
  async callByPath<T = unknown>(
    path: EndpointPath,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    return this.request<T>(SDK_HTTP_METHOD, path, body, options);
  }

  /** Sends a request to one of the declared endpoints. */
  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    const url = this.resolveUrl(path);
    const payload = serializeBody(body);
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    const external = options.signal;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = sanitizeHeaders(this.headers);
      if (options.headers) {
        const extra = sanitizeHeaders(options.headers);
        extra.forEach((value, name) => {
          headers.set(name, value);
        });
      }
      if (this.apiKey !== undefined && this.apiKey.length > 0) {
        headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
      }
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
      const onAbort = (): void => {
        controller.abort();
      };
      if (external) {
        if (external.aborted) controller.abort();
        else external.addEventListener("abort", onAbort, { once: true });
      }

      try {
        const init: RequestInit = {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        };
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) return parseBody(text, response.status) as T;

        const retryable = this.retryableStatuses.includes(response.status);
        let parsedBody: unknown = text;
        try {
          parsedBody = text.length > 0 ? JSON.parse(text) : undefined;
        } catch {
          parsedBody = text;
        }
        const error = new ApiError(`HTTP ${response.status}`, response.status, parsedBody, retryable);
        if (!retryable || attempt >= this.maxRetries) throw error;

        const headerDelay = retryAfterMs(response.headers.get("Retry-After"));
        const backoff = Math.min(
          this.baseDelayMs * this.backoffFactor ** attempt,
          this.maxRetryDelayMs,
        );
        const wait = headerDelay === undefined ? backoff : Math.min(headerDelay, this.maxRetryDelayMs);
        lastError = error;
        if (wait > 0) await delay(wait);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        lastError = error;
        const retryable = isAbortError(error) ? external?.aborted !== true : true;
        if (!retryable || attempt >= this.maxRetries) throw error;
        const wait = Math.min(
          this.baseDelayMs * this.backoffFactor ** attempt,
          this.maxRetryDelayMs,
        );
        if (wait > 0) await delay(wait);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

export function createClient(options: ClientOptions = {}): PortfolioOptimizerClient {
  return new PortfolioOptimizerClient(options);
}
