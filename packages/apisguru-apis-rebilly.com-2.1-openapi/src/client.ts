/**
 * Zero-dependency TypeScript SDK for the Rebilly REST API 2.1
 * (`apisguru-apis-rebilly.com-2.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINTS, type EndpointSpec } from "./endpoints";

export type { EndpointSpec };
export { ENDPOINTS };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters for one SDK call: path variables, query values and JSON body. */
export interface CallParams {
  /** Values substituted into `{placeholder}` segments of the path. */
  path?: Record<string, string | number>;
  /** Query-string values (skipped when `undefined`, `null` or `""`). */
  query?: Record<string, QueryValue>;
  /** JSON request body serialized with `JSON.stringify`. */
  body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the live server of the OpenAPI document. */
  baseUrl?: string;
  /** Secret API key sent in the `REB-API-KEY` header. */
  apiKey?: string;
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

/** Rejection reason for a missing path parameter. */
export class MissingParameterError extends Error {
  readonly parameter: string;

  constructor(parameter: string) {
    super(`Missing required path parameter: ${parameter}`);
    this.name = "MissingParameterError";
    this.parameter = parameter;
  }
}

const DEFAULT_BASE_URL = "https://api.rebilly.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

/** Fill `{placeholder}` segments from a parameter bag. */
export function fillPath(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(PATH_PARAM, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new MissingParameterError(name);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Rebilly REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.REBILLY_KEY });
 * const customers = await client.call("GetCustomerCollection");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** Invoke an operation by its OpenAPI operation id. */
  async call<T = unknown>(operationId: string, params: CallParams = {}, options: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint, params, options);
  }

  /** Invoke an operation by HTTP method and templated path. */
  async send<T = unknown>(
    method: string,
    path: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operationId = `${method.toUpperCase()} ${path}`;
    return this.request<T>({ method: method.toUpperCase(), path, operationId }, params, options);
  }

  /** Resolve a templated path into a concrete URL without performing the request. */
  resolveUrl(path: string, params: CallParams = {}): URL {
    return this.buildUrl(fillPath(path, params.path), params.query);
  }

  private async request<T>(endpoint: EndpointSpec, params: CallParams, options: RequestOptions): Promise<T> {
    const url = this.resolveUrl(endpoint.path, params);
    const hasBody = params.body !== undefined;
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
        if (this.apiKey) {
          headers.set("REB-API-KEY", sanitizeHeaderValue(this.apiKey));
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          body: hasBody ? JSON.stringify(params.body) : undefined,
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
        throw new ApiError(`HTTP ${response.status} for ${endpoint.operationId}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof MissingParameterError) {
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
    throw new Error(`Request failed: ${endpoint.operationId}`);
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
