/**
 * Zero-dependency TypeScript SDK for the Amazon Pinpoint API.
 *
 * Every operation is described once as a table row, and this module turns the
 * table into the `SDK_ENDPOINTS` manifest plus a single generic, typed request
 * pipeline built on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`).
 */
import { ENDPOINT_ROWS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query string map; array values are appended once per item. */
export type QueryMap = Record<string, QueryValue | readonly string[]>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the commercial `us-east-1` Pinpoint endpoint. */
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

/** Parameters accepted by {@link OrchidClient.call}. */
export interface OperationParams {
  /** Values for the `{name}` placeholders of the operation path. */
  path?: Record<string, string | number>;
  query?: QueryMap;
  /** JSON request payload, serialized with `JSON.stringify`. */
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://pinpoint.us-east-1.amazonaws.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const OPERATIONS: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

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

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Amazon Pinpoint API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: signature } });
 * const apps = await client.call("GetApps", { query: { "page-size": "10" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.defaultHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a path template, filling `{name}` placeholders. */
  buildUrl(path: string, pathParams?: Record<string, string | number>, query?: QueryMap): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams ? pathParams[name] : undefined;
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const suffix = filled.startsWith("/") ? filled : `/${filled}`;
    const pathOnly = suffix.split("#")[0] ?? suffix;
    const url = new URL(`${base}${pathOnly}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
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

  /** Look up a table row by operation id. */
  operation(operationId: string): EndpointSpec {
    const endpoint = OPERATIONS.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return endpoint;
  }

  /** Invoke one operation of the manifest by its `operationId`. */
  async call<T = unknown>(operationId: string, params: OperationParams = {}): Promise<T> {
    const endpoint = this.operation(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Generic request pipeline shared by every operation. */
  async request<T = unknown>(method: string, path: string, params: OperationParams = {}): Promise<T> {
    if (params.signal?.aborted) {
      throw new Error("Request aborted");
    }
    const url = this.buildUrl(path, params.path, params.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(params.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    let body: string | undefined;
    if (params.body !== undefined) {
      body = JSON.stringify(params.body);
      headers.set("Content-Type", "application/json");
    }

    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed: unknown = text.length > 0 ? parseJson(text) : undefined;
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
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
