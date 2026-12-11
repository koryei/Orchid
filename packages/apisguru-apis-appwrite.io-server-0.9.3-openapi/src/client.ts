/**
 * Zero-dependency TypeScript SDK for the Appwrite server API (0.9.3).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is described by
 * one row of the endpoint table and exposed through {@link createSdkMethods},
 * while {@link SDK_ENDPOINTS} publishes the full `(METHOD, path)` manifest.
 */
import { ROWS } from "./endpoints";
import {
  AppwriteApiError,
  DEFAULT_RETRY,
  backoffDelay,
  buildUrl,
  isRetryable,
  parseBody,
  retryAfterMs,
  safeHeader,
  sleep,
} from "./http";
import type { PathParams, Query, RetryPolicy, SdkEndpoint } from "./http";

export { AppwriteApiError, buildUrl, parseBody } from "./http";
export type { PathParams, PathValue, Query, QueryValue, RetryPolicy, SdkEndpoint } from "./http";

const DEFAULT_BASE_URL = "https://appwrite.io/v1";

/** Configuration for {@link AppwriteClient}. */
export interface AppwriteClientOptions {
  /** API root, defaults to `https://appwrite.io/v1`. */
  baseUrl?: string;
  /** Project identifier sent as `X-Appwrite-Project`. */
  projectId?: string;
  /** Server API key sent as `X-Appwrite-Key`. */
  apiKey?: string;
  /** Static JWT sent as `X-Appwrite-JWT`. */
  jwt?: string;
  /** Async JWT supplier invoked before every request. */
  getJwt?: () => Promise<string | undefined> | string | undefined;
  /** Locale sent as `X-Appwrite-Locale` when provided. */
  locale?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Custom fetch implementation, defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Retry policy overrides. */
  retry?: Partial<RetryPolicy>;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-call options accepted by every SDK method. */
export interface CallOptions {
  /** Values for the `{placeholders}` of the path template. */
  params?: PathParams;
  /** Query string parameters; arrays are repeated. */
  query?: Query;
  /** JSON object, raw string, `Blob`, `FormData` or `URLSearchParams`. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Readonly<Record<string, string>>;
}

/** A generated SDK method bound to one OpenAPI operation. */
export type EndpointMethod = (options?: CallOptions) => Promise<unknown>;

function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    (typeof Blob !== "undefined" && body instanceof Blob) ||
    (typeof ArrayBuffer !== "undefined" && body instanceof ArrayBuffer)
  );
}

/** Typed client for the Appwrite server API (0.9.3). */
export class AppwriteClient {
  readonly baseUrl: string;
  private readonly projectId?: string;
  private readonly apiKey?: string;
  private readonly jwt?: string;
  private readonly getJwt?: () => Promise<string | undefined> | string | undefined;
  private readonly locale?: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly retry: RetryPolicy;
  private readonly timeoutMs: number;

  constructor(options: AppwriteClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.projectId = options.projectId;
    this.apiKey = options.apiKey;
    this.jwt = options.jwt;
    this.getJwt = options.getJwt;
    this.locale = options.locale;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.retry = { ...DEFAULT_RETRY, ...options.retry };
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * Performs one API call with bounded retries, `Retry-After` awareness and a
   * per-attempt abort timeout. Returns the parsed JSON body (or raw text).
   */
  async call<T = unknown>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, options.params, options.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, options);
      } catch (err) {
        if (attempt >= this.retry.maxRetries || !isRetryable(err)) {
          throw err;
        }
        await sleep(backoffDelay(err, attempt, this.retry));
      }
    }
  }

  private async attempt<T>(method: string, url: string, options: CallOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, safeHeader(value));
    }
    if (this.projectId !== undefined) {
      headers.set("X-Appwrite-Project", safeHeader(this.projectId));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-Appwrite-Key", safeHeader(this.apiKey));
    }
    if (this.locale !== undefined) {
      headers.set("X-Appwrite-Locale", safeHeader(this.locale));
    }
    const token = this.jwt ?? (this.getJwt ? await this.getJwt() : undefined);
    if (token !== undefined) {
      headers.set("X-Appwrite-JWT", safeHeader(token));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, safeHeader(value));
    }

    let payload: BodyInit | undefined;
    if (options.body !== undefined) {
      if (isRawBody(options.body)) {
        payload = options.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AppwriteApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const hinted = retryAfterMs(response.headers, this.retry.maxDelayMs);
      if (hinted !== undefined) {
        error.retryAfterMs = hinted;
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Machine-readable manifest of every operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Looks up one endpoint by `operationId`. */
export function findEndpoint(operationId: string): SdkEndpoint | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/**
 * Builds one bound method per OpenAPI operation, keyed by `operationId`.
 * Each method forwards its options to {@link AppwriteClient.call}.
 */
export function createSdkMethods(client: AppwriteClient): Readonly<Record<string, EndpointMethod>> {
  const methods: Record<string, EndpointMethod> = {};
  for (const [method, path, operationId] of ROWS) {
    methods[operationId] = (options: CallOptions = {}) => client.call(method, path, options);
  }
  return methods;
}
