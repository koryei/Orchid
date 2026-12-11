/**
 * Zero-dependency TypeScript SDK for the App Store Connect API 1.4.1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is reachable through
 * {@link AppStoreConnectClient.call} (by `operationId`) or
 * {@link AppStoreConnectClient.request} (by method and path template), and is
 * declared in {@link SDK_ENDPOINTS} for 100% `(METHOD, path)` parity with
 * `specs/valid/apisguru-apis-apple.com-app-store-connect-1.4.1-openapi.json`.
 *
 * The transport is hardened against hostile input: origin-escape attempts,
 * path traversal, prototype-polluting query keys, CR/LF header injection,
 * credential leakage in error messages and concurrent token-refresh storms.
 */
import { ENDPOINT_ROWS } from "./endpoints";
import { buildUrl, redactUrl, rejectHeaderInjection, sanitizeMessage } from "./client-header";
import type { QueryValue } from "./client-header";

export { buildUrl, redactUrl, rejectHeaderInjection, sanitizeMessage } from "./client-header";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link AppStoreConnectClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.appstoreconnect.apple.com`. */
  baseUrl?: string;
  /** Static bearer token (an App Store Connect API key JWT). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; arrays are joined with commas. */
  query?: Record<string, QueryValue | undefined>;
  /** JSON-serialisable body, or a raw `BodyInit` such as `FormData`. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AppStoreConnectError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs: number | undefined;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppStoreConnectError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.appstoreconnect.apple.com";

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(error: unknown): boolean {
  if (error instanceof AppStoreConnectError) {
    return RETRYABLE_STATUS.has(error.status);
  }
  return error instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeError(error: unknown): unknown {
  if (error instanceof Error) {
    const message = sanitizeMessage(error.message);
    if (message !== error.message) {
      const replacement = new Error(message);
      replacement.name = error.name;
      return replacement;
    }
  }
  return error;
}

/** Typed client for the App Store Connect API. */
export class AppStoreConnectClient {
  readonly baseUrl: string;
  private readonly options: ClientOptions;
  private readonly fetchFn: typeof globalThis.fetch;
  private inFlightToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.options = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Resolves the bearer token, collapsing concurrent refreshes into a single
   * supplier call so parallel requests cannot race an OAuth refresh.
   */
  private resolveToken(): Promise<string | undefined> {
    if (this.options.token !== undefined) {
      return Promise.resolve(this.options.token);
    }
    const supplier = this.options.getToken;
    if (!supplier) {
      return Promise.resolve(undefined);
    }
    if (this.inFlightToken === null) {
      const next = Promise.resolve().then(() => supplier());
      this.inFlightToken = next;
      return next.finally(() => {
        if (this.inFlightToken === next) {
          this.inFlightToken = null;
        }
      });
    }
    return this.inFlightToken;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const maxRetries = this.options.maxRetries ?? 2;
    const baseDelayMs = this.options.baseDelayMs ?? 50;
    let attempt = 0;
    for (;;) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (error) {
        if (attempt >= maxRetries || !isRetryable(error)) {
          throw error;
        }
        const hinted =
          error instanceof AppStoreConnectError && error.retryAfterMs !== undefined
            ? error.retryAfterMs
            : baseDelayMs * (attempt + 1);
        attempt += 1;
        await sleep(hinted);
      }
    }
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  call<T>(operationId: string, opts: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS_BY_OPERATION_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    const merged = { ...(this.options.headers ?? {}), ...(opts.headers ?? {}) };
    for (const [key, value] of Object.entries(merged)) {
      headers.set(rejectHeaderInjection(key), rejectHeaderInjection(value));
    }
    let token: string | undefined;
    try {
      token = await this.resolveToken();
    } catch (error) {
      throw sanitizeError(error);
    }
    if (token) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${token}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData || opts.body instanceof URLSearchParams) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timeoutMs = this.options.timeoutMs ?? 15_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AppStoreConnectError(
        sanitizeMessage(`HTTP ${response.status} for ${method} ${redactUrl(url)}`),
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } catch (error) {
      throw sanitizeError(error);
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Index of {@link SDK_ENDPOINTS} by OpenAPI `operationId`. */
export const ENDPOINTS_BY_OPERATION_ID: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);
