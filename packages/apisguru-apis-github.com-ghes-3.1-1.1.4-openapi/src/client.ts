/**
 * Zero-dependency TypeScript SDK for the GitHub Enterprise Server 3.1 REST API
 * (`apisguru-apis-github.com-ghes-3.1-1.1.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_ROWS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Primitive accepted inside a path parameter. */
export type ParamValue = string | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Token sent as `Authorization: token <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  /** Caller abort signal, forwarded to the underlying request. */
  signal?: AbortSignal;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
}

/** Options accepted by {@link OrchidClient.request}. */
export interface CallOptions extends RequestOptions {
  /** Values substituted into `{name}` placeholders of the path template. */
  pathParams?: Record<string, ParamValue>;
  /** Query-string parameters, skipped when `undefined`, `null` or `""`. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
}

/** Error raised for non-2xx responses, malformed payloads or transport failures. */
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

const DEFAULT_BASE_URL = "https://HOSTNAME/api/v3";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH_VALUE = /[/\\?#\u0000-\u001f\u007f]/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(name: string, value: ParamValue): string {
  const text = String(value);
  if (text.length === 0 || UNSAFE_PATH_VALUE.test(text) || text === "." || text === "..") {
    throw new Error(`Unsafe value for path parameter "${name}"`);
  }
  return encodeURIComponent(text);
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

/** Replace every `{name}` placeholder of a path template. */
export function expandPath(template: string, params: Record<string, ParamValue> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodePathParam(name, value);
  });
}

/**
 * Typed client for the GitHub Enterprise Server REST API.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a known endpoint path without leaving the configured origin. */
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.append(key, String(value));
      }
    }
    return url;
  }

  /** Find an endpoint by `operationId`. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by `operationId`. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Execute an HTTP request against a path template. */
  async request<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(expandPath(path, options.pathParams), options.query);
    const upperMethod = method.toUpperCase();
    const hasBody = options.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/vnd.github.v3+json");
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `token ${sanitizeHeaderValue(this.token)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: hasBody ? JSON.stringify(options.body) : undefined,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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

  /** `GET` helper for a path template. */
  get<T = unknown>(path: string, options: Omit<CallOptions, "body"> = {}): Promise<T> {
    return this.request<T>("GET", path, options);
  }

  /** `POST` helper for a path template. */
  post<T = unknown>(path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>("POST", path, options);
  }

  /** `PATCH` helper for a path template. */
  patch<T = unknown>(path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>("PATCH", path, options);
  }

  /** `PUT` helper for a path template. */
  put<T = unknown>(path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>("PUT", path, options);
  }

  /** `DELETE` helper for a path template. */
  delete<T = unknown>(path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>("DELETE", path, options);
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
