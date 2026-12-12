/**
 * Transport of the Amazon CodeCatalyst SDK.
 *
 * Origin locking, header hardening, bounded payloads, timeouts, abort signals,
 * retry with backoff and single-flight OAuth refresh live here so each endpoint
 * method of the client stays a one-line wrapper.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController.
 */
import { assertSafeHeaders, assertSafeHeaderValue, assertSafePathParam, assertSafePayload, isAborted, redactSensitive, resolveSameOrigin, toQueryString } from "./guards";
import type { AccessTokenProvider, CallOptions, JsonObject, QueryValue } from "./types";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Error thrown for every non-2xx response. */
export class CodeCatalystApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeCatalystApiError";
    this.status = status;
    this.body = body;
  }
}

/** Settings shared by every client instance. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly headers?: Record<string, string>;
  readonly fetch?: typeof globalThis.fetch;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly signal?: AbortSignal;
  readonly tokenProvider?: AccessTokenProvider;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Base client: one hardened request pipeline for every endpoint. */
export class CodeCatalystTransport {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: AccessTokenProvider | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(config: TransportConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Obtains an access token, coalescing concurrent callers onto one refresh so
   * a burst of requests can never trigger parallel token exchanges.
   */
  async getAccessToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = Promise.resolve()
        .then(() => this.tokenProvider?.() ?? "")
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  /** Fills `{param}` placeholders in a path template, validating each value. */
  private expand(template: string, params: Record<string, string | number>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      const text = String(value);
      assertSafePathParam(key, text);
      return encodeURIComponent(text);
    });
  }

  /** Builds the final header set, rejecting any injected header. */
  private buildHeaders(extra: Record<string, string>, token: string | undefined): Headers {
    const merged: Record<string, string> = { ...this.defaultHeaders, ...extra };
    if (token !== undefined) {
      assertSafeHeaderValue("Authorization", token);
      merged.Authorization = `Bearer ${token}`;
    }
    assertSafeHeaders(merged);
    return new Headers(merged);
  }

  /**
   * Sends one request, retrying transient failures with backoff.
   *
   * A caller-initiated abort is never retried: once the external signal fires
   * the request is finished, while a client-side timeout or a transport error
   * still consumes the retry budget.
   */
  protected async request<T>(
    httpMethod: string,
    template: string,
    pathParams: Record<string, string | number>,
    body: JsonObject | undefined,
    options: CallOptions
  ): Promise<T> {
    assertSafeHeaders(options.headers ?? {});
    if (body !== undefined) {
      assertSafePayload(body, "request body");
    }
    const queryString = toQueryString(options.query ?? {});
    const path = this.expand(template, pathParams);
    const url = this.buildUrl(queryString.length > 0 ? `${path}?${queryString}` : path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;
    if (isAborted(external)) {
      throw new Error(`Request aborted before it was sent: ${httpMethod} ${path}`);
    }
    const token = await this.getAccessToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let cancelledExternally = false;
      const onAbort = (): void => {
        cancelledExternally = true;
        controller.abort();
      };
      external?.addEventListener("abort", onAbort);
      try {
        const headers = this.buildHeaders(options.headers ?? {}, token);
        const response = await this.fetchImpl(url, {
          method: httpMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeCatalystApiError(
          `HTTP ${response.status} for ${httpMethod} ${path}`,
          response.status,
          redactSensitive(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeCatalystApiError || cancelledExternally) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Query value cast used when routing a flat input object. */
  protected static queryValue(value: unknown): QueryValue {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return value;
    }
    return undefined;
  }
}
