/**
 * Zero-dependency TypeScript SDK for the Google Cloud Identity API v1.
 *
 * Pure Web Standards transport (`fetch`, `URL`, `Headers`, `AbortController`)
 * with retries, timeouts, origin pinning and secret-free errors. Every
 * operation is described once in `./operations` and generated from that table.
 */
import type { Operation } from "./types";
import {
  PAYLOAD_BOUNDS,
  assertBoundedPlainData,
  assertSafeQueryKey,
  assertValidHeaders,
  encodeResourcePath,
  parseBaseUrl,
  redactSecrets,
  sanitizeError,
  validateHeader,
} from "./security";
import { installOperations, SDK_ENDPOINTS } from "./operations";
import type { CloudIdentityMethods } from "./methods";

export { SDK_ENDPOINTS };
export type * from "./params";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value types accepted for query string parameters. */
export type QueryValue = string | number | boolean | undefined;

/** Re-exported long-running operation type. */
export type LongRunningOperation = Operation;

/** Configuration for {@link CloudIdentityClient}. */
export interface CloudIdentityClientOptions {
  /** API root, defaults to `https://cloudidentity.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async token supplier, invoked before every request. */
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

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values interpolated into `{placeholders}` of the path template. */
  pathParams?: Record<string, string>;
  /** Query parameters; `undefined` values are dropped. */
  query?: object;
  /** JSON-serialisable request body. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class CloudIdentityApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudIdentityApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 5000;
const DEFAULT_BASE_URL = "https://cloudidentity.googleapis.com";

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
  query?: object
): string {
  const base = parseBaseUrl(baseUrl);
  const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourcePath(value);
  });
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
      if (value === undefined || value === null) {
        continue;
      }
      if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
        throw new Error(`Unsupported query value for "${key}"`);
      }
      url.searchParams.set(assertSafeQueryKey(key), String(value));
    }
  }
  return url.toString();
}

/** True when a failure is worth another attempt. */
function isRetryable(err: unknown): boolean {
  return err instanceof CloudIdentityApiError ? RETRYABLE.has(err.status) : err instanceof Error;
}

/** Typed client for the Google Cloud Identity API v1. */
export class CloudIdentityClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CloudIdentityClientOptions = {}) {
    this.baseUrl = parseBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL).origin;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    assertValidHeaders(this.headers);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    if (opts.body !== undefined) {
      assertBoundedPlainData(opts.body, PAYLOAD_BOUNDS);
    }
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.send<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof CloudIdentityApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, hinted));
      }
    }
  }

  private async send<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...opts.headers })) {
      validateHeader(key, value);
      headers.set(key, value);
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      validateHeader("Authorization", `Bearer ${bearer}`);
      headers.set("Authorization", `Bearer ${bearer}`);
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      let parsed: unknown;
      try {
        parsed = text.length === 0 ? undefined : JSON.parse(text);
      } catch {
        parsed = text;
      }
      if (response.ok) {
        return parsed as T;
      }
      throw this.failure(method, url, response, parsed, bearer);
    } catch (err) {
      if (err instanceof CloudIdentityApiError) {
        throw err;
      }
      throw sanitizeError(err, [bearer]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Builds a redacted API error, honouring a bounded `Retry-After` hint. */
  private failure(method: string, url: string, response: Response, parsed: unknown, bearer?: string): CloudIdentityApiError {
    const message = redactSecrets(`HTTP ${response.status} for ${method} ${url}`, [bearer, this.token]);
    const error = new CloudIdentityApiError(message, response.status, parsed);
    const retryAfter = Number(response.headers.get("Retry-After") ?? "");
    if (RETRYABLE.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
      error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return error;
  }
}

/** Typed method surface of {@link CloudIdentityClient}, one method per endpoint. */
export interface CloudIdentityClient extends CloudIdentityMethods {}

installOperations(CloudIdentityClient.prototype as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>);
