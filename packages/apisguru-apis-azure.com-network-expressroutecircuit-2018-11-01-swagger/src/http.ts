/**
 * Hardened Web-Standards HTTP core for the Azure Network ExpressRouteCircuit
 * SDK. Uses only `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every untrusted value (path parameters, query names/values, header names and
 * values, JSON bodies, base URL) passes through the validators in
 * `./security` before it reaches the network, and credentials are stripped
 * from anything that can be surfaced to a caller.
 */

import {
  assertSafeBaseUrl,
  assertSafeJson,
  assertSameOrigin,
  redactError,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "./security";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Constructor options for the HTTP client. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-11-01`. */
  apiVersion?: string;
  /** Bearer token (or token provider) for Azure Active Directory auth. */
  token?: string | (() => Promise<string | undefined> | string | undefined);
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

/** Options for the low-level {@link OrchidHttpClient.request} helper. */
export interface RawRequestOptions extends RequestOptions {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-01";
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
 * Shared request pipeline: URL construction, auth, retries and redaction.
 */
export class OrchidHttpClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  protected readonly tokenSource: ClientOptions["token"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenSource = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Resolve the bearer token with a single-flight guard so concurrent
   * requests share one refresh instead of racing the token endpoint.
   */
  protected resolveToken(): Promise<string | undefined> | string | undefined {
    const source = this.tokenSource;
    if (typeof source !== "function") {
      return source;
    }
    if (this.tokenPromise === null) {
      this.tokenPromise = Promise.resolve()
        .then(() => source())
        .finally(() => {
          this.tokenPromise = null;
        });
    }
    return this.tokenPromise;
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    assertSafeBaseUrl(base);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    assertSameOrigin(url, base.origin);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Execute any OpenAPI operation by method, path template and parameters. */
  async request<T>(method: string, pathTemplate: string, options: RawRequestOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    const upperMethod = method.toUpperCase();
    if (options.body !== undefined) {
      assertSafeJson(options.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const safeText = token ? redactSecrets(text, token) : text;
        const parsed = parseBody(safeText, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = redactError(error, token);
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
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}
