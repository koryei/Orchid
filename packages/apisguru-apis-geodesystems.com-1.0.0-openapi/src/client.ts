/**
 * Zero-dependency TypeScript SDK for the geodesystems.com data API
 * (`apisguru-apis-geodesystems.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_BY_KEY, SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form query parameters keyed by their OpenAPI names. */
export type QueryParams = Record<string, QueryValue>;

/** JSON payload returned by an operation. */
export type JsonValue = unknown;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Result of a raw operation call. */
export interface CallResult {
  readonly status: number;
  readonly body: JsonValue;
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

const DEFAULT_BASE_URL = "https://geodesystems.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonValue {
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

function validate(endpoint: EndpointSpec, params: QueryParams): void {
  const accepted = new Set(endpoint.params);
  for (const key of Object.keys(params)) {
    if (!accepted.has(key)) {
      throw new Error(`Unsupported parameter "${key}" for ${endpoint.method} ${endpoint.path}`);
    }
  }
  for (const key of endpoint.required) {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required parameter "${key}" for ${endpoint.method} ${endpoint.path}`);
    }
  }
}

/**
 * Typed client for the geodesystems.com data API.
 *
 * Every operation of the OpenAPI document is reachable through
 * {@link OrchidClient.call}; endpoints and parameters are validated against
 * {@link SDK_ENDPOINTS} before any request is issued.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** Resolve an operation by `METHOD path` key. */
  endpoint(method: string, path: string): EndpointSpec {
    const key = `${method.toUpperCase()} ${path}`;
    const endpoint = ENDPOINT_BY_KEY.get(key);
    if (!endpoint) {
      throw new Error(`Unknown endpoint: ${key}`);
    }
    return endpoint;
  }

  /** Execute any operation of the API by its `METHOD path` key. */
  async call(
    method: string,
    path: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const endpoint = this.endpoint(method, path);
    validate(endpoint, params);
    return this.request<JsonValue>(endpoint.method, endpoint.path, params, options);
  }

  /** Execute any operation and keep the HTTP status alongside the body. */
  async callRaw(
    method: string,
    path: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<CallResult> {
    const endpoint = this.endpoint(method, path);
    validate(endpoint, params);
    return this.requestRaw(endpoint.method, endpoint.path, params, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.requestRaw(method, path, query, options);
    return result.body as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions
  ): Promise<CallResult> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
