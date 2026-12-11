/**
 * Zero-dependency TypeScript SDK for the Crucible REST API
 * (`apisguru-apis-crucible.local-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_BY_ID, SDK_ENDPOINTS, fillPath, type EndpointSpec } from "./endpoints";

export { ENDPOINT_BY_ID, SDK_ENDPOINTS, fillPath, type EndpointSpec } from "./endpoints";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters accepted by a generic {@link OrchidClient.call} invocation. */
export interface CallParams {
  /** Values for the `{placeholder}` segments of the endpoint path. */
  path?: Record<string, string | number>;
  /** Query-string parameters (undefined/null/empty values are skipped). */
  query?: Record<string, QueryValue>;
  /** JSON request body, serialised with `JSON.stringify`. */
  body?: unknown;
  /** Raw request body, sent as-is (takes precedence over `body`). */
  rawBody?: string;
  /** Content type of a raw body (default `application/json`). */
  contentType?: string;
}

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

const DEFAULT_BASE_URL = "http://crucible.local/context";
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

function parseBody(text: string, ok: boolean): unknown {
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
 * Typed client for the Crucible REST API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://localhost:8080" });
 * const projects = await client.call("getAllProjects");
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one documented operation by its `operationId`. */
  async call<T = unknown>(
    operationId: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.invoke<T>(endpoint, params, options);
  }

  /** Invoke one documented operation by `(METHOD, path)` pair. */
  async callEndpoint<T = unknown>(
    method: string,
    path: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find(
      (entry) => entry.method === method.toUpperCase() && entry.path === path
    );
    if (!endpoint) {
      throw new Error(`Unknown endpoint: ${method} ${path}`);
    }
    return this.invoke<T>(endpoint, params, options);
  }

  private async invoke<T>(
    endpoint: EndpointSpec,
    params: CallParams,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(endpoint.path, params.path ?? {});
    const url = this.buildUrl(path, params.query);
    const payload = params.rawBody ?? (params.body === undefined ? undefined : JSON.stringify(params.body));
    return this.request<T>(endpoint.method, path, url, payload, params.contentType, options);
  }

  private async request<T>(
    method: string,
    path: string,
    url: URL,
    payload: string | undefined,
    contentType: string | undefined,
    options: RequestOptions
  ): Promise<T> {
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
        if (payload !== undefined) {
          headers.set("Content-Type", contentType ?? "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/* ------------------------------------------------------------------ */
/* Typed convenience methods, one per documented operation.            */
/* ------------------------------------------------------------------ */

export interface CrucibleSdk {
  login(params?: CallParams, options?: RequestOptions): Promise<unknown>;
  loginPost(params?: CallParams, options?: RequestOptions): Promise<unknown>;
  getAllProjects(params?: CallParams, options?: RequestOptions): Promise<unknown>;
  getProject(params?: CallParams, options?: RequestOptions): Promise<unknown>;
  getAllRepositories(params?: CallParams, options?: RequestOptions): Promise<unknown>;
}

/**
 * Build an object with one method per documented `operationId`.
 * Each method forwards to {@link OrchidClient.call}.
 */
export function createSdk(client: OrchidClient): Record<string, (params?: CallParams, options?: RequestOptions) => Promise<unknown>> {
  const sdk: Record<string, (params?: CallParams, options?: RequestOptions) => Promise<unknown>> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    sdk[endpoint.operationId] = (params: CallParams = {}, options: RequestOptions = {}) =>
      client.call(endpoint.operationId, params, options);
  }
  return sdk;
}
