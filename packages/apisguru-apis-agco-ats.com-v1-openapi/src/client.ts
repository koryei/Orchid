/**
 * Zero-dependency TypeScript SDK for the AGCO API (`v1`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row in a table under `endpoints/`, and every call is
 * dispatched through one generic, typed {@link OrchidClient.call}.
 */

import { ROUTES, type Route, type RouteParams, type RouteRow, type RouteTable } from "./endpoints";
import {
  TokenStore,
  assertNoPrototypePollution,
  assertSafePath,
  assertSafePathValue,
  assertSafeQuery,
  redactSecret,
  sanitizeHeaderValue,
  sanitizeMessage,
  type TokenRefresher,
} from "./security";

export { ROUTES, type Route, type RouteParams, type RouteRow, type RouteTable };
export { TokenStore, type TokenRefresher } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * 100% of the operations defined in the OpenAPI document, derived from
 * {@link ROUTES} so the manifest can never drift from the dispatcher.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(ROUTES).map(([operationId, route]) => ({
  method: route.method,
  path: route.path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathValue = string | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  token?: string;
  /** Optional single-flight token refresher used after a 401 response. */
  refreshToken?: TokenRefresher;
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

/** Arguments for one {@link OrchidClient.call} invocation. */
export interface CallOptions {
  /** Values for the route's `{placeholder}` path segments. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON-serialisable request body (sent for methods that accept one). */
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://secure.agco-ats.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  try {
    assertNoPrototypePollution(parsed);
  } catch {
    throw new ApiError("Unsafe JSON response rejected", 200, undefined);
  }
  return parsed;
}

function fillPath(template: string, pathParams: Record<string, PathValue> | undefined): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    const raw = String(value);
    assertSafePathValue(name, raw);
    return encodeURIComponent(raw);
  });
  return assertSafePath(filled);
}

/**
 * Typed client for the AGCO API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AGCO_TOKEN });
 * const brands = await client.call("Brands_Brands");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly tokens: TokenStore;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.tokens = new TokenStore(options.token, options.refreshToken);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Route metadata (method, path template, path parameter names) for an operation. */
  route(operationId: string): Route {
    const route = Object.prototype.hasOwnProperty.call(ROUTES, operationId) ? ROUTES[operationId] : undefined;
    if (!route) {
      throw new Error(`Unknown operation: ${sanitizeMessage(operationId, 80)}`);
    }
    return route;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    const params = query ?? {};
    assertSafeQuery(params);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one of the operations in {@link SDK_ENDPOINTS} by its operation id. */
  async call<T = unknown>(
    operationId: string,
    options: CallOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<T> {
    const route = this.route(operationId);
    const path = fillPath(route.path, options.pathParams);
    return this.request<T>(route.method, path, options.query ?? {}, options.body, requestOptions);
  }

  /**
   * Escape hatch for operations not covered by the manifest: performs a raw
   * request against the configured origin.
   */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const safePath = sanitizeMessage(path, 200);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = this.tokens.token;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined && method !== "GET" && method !== "HEAD") {
          assertNoPrototypePollution(body);
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokens.canRefresh() && attempt < this.maxRetries) {
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${safePath}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.redactedError(error, method, safePath);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw this.redactedError(lastError, method, safePath);
  }

  /** Rotate the token once, failing closed with a redacted message. */
  private async refreshToken(): Promise<void> {
    try {
      await this.tokens.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "token refresh failed";
      throw new ApiError(redactSecret(sanitizeMessage(message), this.tokens.token), 401, undefined);
    }
  }

  private redactedError(error: unknown, method: string, safePath: string): Error {
    if (error instanceof Error) {
      return new Error(redactSecret(sanitizeMessage(error.message), this.tokens.token));
    }
    return new Error(`Request failed: ${method} ${safePath}`);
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
