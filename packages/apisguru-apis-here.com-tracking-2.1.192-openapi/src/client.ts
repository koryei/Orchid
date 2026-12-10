/**
 * Zero-dependency TypeScript SDK for the HERE Tracking API
 * (`apisguru-apis-here.com-tracking-2.1.192-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is reachable
 * through {@link OrchidClient.call} and mirrored in {@link SDK_ENDPOINTS}.
 */
import { GENERATED_OPERATIONS } from "./endpoints.generated";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the HERE Tracking OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = GENERATED_OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** Default API root, taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://tracking.api.here.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter map; array values are serialized as repeated parameters. */
export type QueryMap = Record<string, QueryValue | readonly (string | number)[]>;

/** Header map. */
export type HeaderMap = Record<string, string>;

/** Input accepted by every operation call. */
export interface OperationInput {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters (undefined and null values are dropped). */
  query?: QueryMap;
  /** Extra request headers, merged over the client defaults. */
  headers?: HeaderMap;
  /** JSON request body, serialized with `JSON.stringify`. */
  body?: unknown;
  /** Raw request body, used instead of `body` when provided. */
  rawBody?: BodyInit;
  /** Content type for `rawBody` (defaults to `application/octet-stream`). */
  contentType?: string;
  /** Abort signal forwarded to `fetch`. */
  signal?: AbortSignal;
  /** Request timeout override in milliseconds. */
  timeoutMs?: number;
}

/** Parsed HTTP response returned by {@link OrchidClient.request}. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: HeaderMap;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OPERATIONS = new Map<string, (typeof GENERATED_OPERATIONS)[number]>(
  GENERATED_OPERATIONS.map((operation) => [operation.operationId, operation])
);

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

function isJsonContentType(contentType: string): boolean {
  return contentType.includes("json");
}

/**
 * Typed client for the HERE Tracking API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.HERE_TOKEN });
 * const events = await client.call("getEvents", { query: { count: 10 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<HeaderMap>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Operation metadata for a given `operationId`, when the document defines it. */
  operation(operationId: string): EndpointSpec | undefined {
    const found = OPERATIONS.get(operationId);
    return found ? { method: found.method, path: found.path, operationId: found.operationId } : undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string | number> = {}, query: QueryMap = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke an OpenAPI operation by its `operationId`. */
  async call<T = unknown>(operationId: string, input: OperationInput = {}): Promise<T> {
    const operation = OPERATIONS.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const response = await this.request<T>(operation.method, operation.path, input);
    return response.data;
  }

  /** Perform a single HTTP request against an endpoint path. */
  async request<T = unknown>(
    method: string,
    path: string,
    input: OperationInput = {}
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(path, input.pathParams, input.query);
    const timeoutMs = input.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token) {
          headers.set("Authorization", `Bearer ${this.token}`);
        }
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined;
        if (input.rawBody !== undefined) {
          body = input.rawBody;
          headers.set("Content-Type", input.contentType ?? "application/octet-stream");
        } else if (input.body !== undefined) {
          body = JSON.stringify(input.body);
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const contentType = response.headers.get("content-type") ?? "";
        const parsed: unknown =
          text.length === 0
            ? undefined
            : isJsonContentType(contentType)
              ? (JSON.parse(text) as unknown)
              : text;

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed as T };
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
        input.signal?.removeEventListener("abort", forwardAbort);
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
