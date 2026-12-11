/**
 * Zero-dependency TypeScript SDK for the Content API for Shopping
 * (`apisguru-apis-googleapis.com-content-v2-openapi`).
 *
 * One generic request function drives every endpoint; the operation table in
 * `./endpoints` describes method, path and operationId for 100% of the
 * OpenAPI operations, so nothing is hand-typed per endpoint.
 *
 * Runtime dependencies: none. Only Web Standards are used
 * (`fetch`, `URL`, `URLSearchParams`, `Headers`, `AbortController`).
 */
import { ENDPOINT_ROWS, fillPath, type EndpointRow } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(
  (row: EndpointRow): EndpointSpec => ({ method: row[0], path: row[1], operationId: row[2] })
);

/** Index of endpoints by `METHOD path`. */
export const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra headers merged into this request only. */
  headers?: Record<string, string>;
  /** JSON body, serialized with `JSON.stringify` when present. */
  body?: unknown;
  /** Query parameters appended to the endpoint path. */
  query?: Record<string, QueryValue>;
  /** Values substituted into `{placeholders}` of the path. */
  pathParams?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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

/** Error thrown for non-2xx responses. */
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

/** Default API root taken from `servers[0].url` of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://shoppingcontent.googleapis.com/content/v2";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

function sanitizeHeader(name: string, value: string): readonly [string, string] {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return [name, value];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || /^\s*[{[]/.test(text)) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, item);
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Content API for Shopping.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const account = await client.call("GET", "/{merchantId}/accounts/{accountId}", {
 *   pathParams: { merchantId: "123", accountId: "456" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Every operation this client can call. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Look up an operation by method and OpenAPI path. */
  findEndpoint(method: string, path: string): EndpointSpec | undefined {
    return ENDPOINT_INDEX.get(`${method.toUpperCase()} ${path}`);
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Call any operation of the OpenAPI document through the generic request path. */
  async call<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    if (!this.findEndpoint(method, path)) {
      throw new Error(`Unknown endpoint: ${method.toUpperCase()} ${path}`);
    }
    return this.request<T>(method, path, options);
  }

  /** Invoke an operation by its `operationId`. */
  async callByOperationId<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, options.pathParams ?? {}, options.query ?? {});
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(...sanitizeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        const init: RequestInit = { method: method.toUpperCase(), headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method.toUpperCase()} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method.toUpperCase()} ${path}`);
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
