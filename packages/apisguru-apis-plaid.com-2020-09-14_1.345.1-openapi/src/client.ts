/**
 * Zero-dependency TypeScript SDK for The Plaid API
 * (`apisguru-apis-plaid.com-2020-09-14_1.345.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request is validated by {@link ./security} first: paths cannot escape
 * the origin, headers cannot be split, bodies cannot pollute prototypes, and
 * secrets never reach an error message.
 */

import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import {
  RefreshLock,
  SecurityError,
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafePath,
  fillPathParams,
  redactSecrets,
  serializeBody,
} from "./security";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON value returned by most Plaid endpoints. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object payload accepted as a request body. */
export type JsonObject = { [key: string]: JsonValue };

/** Values substituted into the `{name}` placeholders of a path template. */
export type PathParams = Readonly<Record<string, string>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Plaid `client_id`, sent as the `PLAID-CLIENT-ID` header when set. */
  clientId?: string;
  /** Plaid `secret`, sent as the `PLAID-SECRET` header when set. */
  secret?: string;
  /** Plaid API version, sent as the `Plaid-Version` header when set. */
  plaidVersion?: string;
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

const DEFAULT_BASE_URL = "https://production.plaid.com";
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
 * Typed client for The Plaid API.
 *
 * @example
 * const client = new OrchidClient({ clientId, secret });
 * const accounts = await client.call("accountsGet", { access_token });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly clientId: string | undefined;
  private readonly secret: string | undefined;
  private readonly plaidVersion: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshLock = new RefreshLock();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.clientId = options.clientId;
    this.secret = options.secret;
    this.plaidVersion = options.plaidVersion;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const origin = assertSafeBaseUrl(this.baseUrl);
    assertSafePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError("SSRF_ORIGIN", `Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new SecurityError("SSRF_ORIGIN", "URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Invoke any operation of {@link SDK_ENDPOINTS} by its operation id.
   *
   * @param operationId OpenAPI `operationId`.
   * @param body JSON request body (default `{}`).
   * @param options Per-call abort signal.
   */
  async call<T = JsonValue>(
    operationId: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, body, options);
  }

  /** Invoke an operation addressed by HTTP method and OpenAPI path template. */
  async callPath<T = JsonValue>(
    method: string,
    path: string,
    body: JsonObject = {},
    options: RequestOptions = {},
    params: PathParams = {}
  ): Promise<T> {
    const upper = method.toUpperCase();
    assertSafePath(path);
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.method === upper && entry.path === path);
    if (!endpoint) {
      throw new Error(`Unknown endpoint: ${upper} ${path}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, body, options, params);
  }

  /**
   * Run a token refresh exactly once even under concurrency, redacting the
   * token from any failure that escapes.
   */
  async refreshToken(factory: () => Promise<string>): Promise<string> {
    try {
      return await this.refreshLock.refresh(factory);
    } catch (error) {
      throw this.redactError(error);
    }
  }

  /** Redact this client's credentials from an error message. */
  redactError(error: unknown): unknown {
    const secrets = [this.secret, this.clientId];
    if (error instanceof Error) {
      error.message = redactSecrets(error.message, secrets);
      return error;
    }
    return new Error(redactSecrets(String(error), secrets));
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value, key));
    }
    headers.set("Accept", "application/json");
    headers.set("Content-Type", "application/json");
    if (this.clientId !== undefined) {
      headers.set("PLAID-CLIENT-ID", assertSafeHeaderValue(this.clientId, "PLAID-CLIENT-ID"));
    }
    if (this.secret !== undefined) {
      headers.set("PLAID-SECRET", assertSafeHeaderValue(this.secret, "PLAID-SECRET"));
    }
    if (this.plaidVersion !== undefined) {
      headers.set("Plaid-Version", assertSafeHeaderValue(this.plaidVersion, "Plaid-Version"));
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject,
    options: RequestOptions,
    params: PathParams = {}
  ): Promise<T> {
    const concrete = fillPathParams(path, params);
    const url = this.buildUrl(concrete);
    assertSafeJson(body);
    const payload = serializeBody(body);
    const headers = this.buildHeaders();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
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
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${concrete}`, [this.secret]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        lastError = this.redactError(error);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${concrete}`);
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
