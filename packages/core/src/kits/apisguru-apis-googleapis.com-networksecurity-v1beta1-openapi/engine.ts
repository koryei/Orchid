/**
 * Request engine of the Network Security SDK: URL construction, credential
 * handling, retries and response parsing. It uses only Web Standards
 * (`fetch`, `URL`, `Headers`, `AbortController`).
 */

import {
  assertHeaderName,
  assertSafeQueryKey,
  assertSafeQueryValue,
  fillPath,
  guardHeaderValue,
  parseRetryAfter,
  readLimited,
  redactSecrets,
  sanitizeJson,
  sleep,
} from "./harden";
import type { AuthProvider, ClientOptions, FetchLike, QueryBag, RequestOptions } from "./models";

export { SDK_ENDPOINTS } from "./routes";
export type { EndpointSpec } from "./routes";
export { parseRetryAfter, redactSecrets } from "./harden";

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

/** API root of the OpenAPI document. */
export const BASE_URL = "https://networksecurity.googleapis.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

/** Parse a JSON body, keeping the raw text for non-JSON error payloads. */
export function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 512));
    }
    return text.slice(0, 512);
  }
}

/** Shared transport: URL building, single-flight tokens and retried calls. */
export class RequestEngine {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly backoff: number;
  private readonly fetchFn: FetchLike;
  private readonly auth: AuthProvider | undefined;
  private token: string | null = null;
  private pending: Promise<string> | null = null;
  private rejected: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.backoff = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.auth = options.auth;
  }

  /**
   * Expand a path template and attach query parameters.
   *
   * The resolved URL is pinned to the configured origin, so a hostile path
   * parameter or query key can never redirect the request to another host.
   */
  buildUrl(template: string, pathParams: Record<string, string> = {}, query: QueryBag = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const baseUrl = new URL(base);
    const url = new URL(base + fillPath(template, pathParams));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username || url.password) {
      throw new Error("Credentials in URLs are not allowed (SSRF blocked)");
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      assertSafeQueryKey(key);
      const text = String(value);
      assertSafeQueryValue(text);
      url.searchParams.set(key, text);
    }
    return url;
  }

  /**
   * Resolve the bearer credential with single-flight semantics: concurrent
   * callers share one in-flight refresh instead of stampeding the token server.
   *
   * A failed lookup is cleared, so the next call retries the provider instead
   * of replaying the same rejection for the lifetime of the client.
   */
  private async currentToken(): Promise<string | null> {
    const auth = this.auth;
    if (!auth) {
      return null;
    }
    if (this.token !== null) {
      return this.token;
    }
    if (this.pending === null) {
      const inFlight = auth.getToken().then(
        (value) => {
          if (this.pending === inFlight) {
            this.token = value;
            this.pending = null;
          }
          return value;
        },
        (error: unknown) => {
          if (this.pending === inFlight) {
            this.pending = null;
          }
          throw error;
        }
      );
      this.pending = inFlight;
    }
    return this.pending;
  }

  /**
   * Drop the cached credential after it was rejected by the service.
   *
   * Only the credential that was actually rejected is discarded, and only the
   * first time: a concurrent request may already have installed a fresh token,
   * and reporting the same rejection twice would trigger a refresh stampede.
   */
  private rejectToken(token: string): void {
    if (this.rejected === token) {
      return;
    }
    this.rejected = token;
    if (this.token === token) {
      this.token = null;
      this.pending = null;
    }
    this.auth?.invalidate?.(token);
  }

  /**
   * Execute one request with timeout, retries, abort forwarding and JSON parsing.
   * `query` keys are sent verbatim; empty values are dropped.
   */
  protected async call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: QueryBag,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, { ...query, ...options.query });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    let attempt = 0;
    let refreshed = false;
    let lastError: unknown = null;
    const aborted = (): boolean => options.signal?.aborted === true;

    while (attempt <= this.retries) {
      // A caller that aborted during backoff must not fire another attempt.
      if (aborted()) {
        throw new Error(`Request aborted: ${method} ${template}`);
      }
      const token = await this.currentToken();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), guardHeaderValue(value));
        }
        if (token !== null) {
          headers.set("Authorization", `Bearer ${guardHeaderValue(token)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await readLimited(response), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && token !== null && this.auth && !refreshed) {
          refreshed = true;
          this.rejectToken(token);
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          attempt += 1;
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter > 0 ? Math.min(retryAfter, MAX_RETRY_DELAY_MS) : this.backoff * attempt);
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${url.pathname}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (aborted()) {
          throw new Error(`Request aborted: ${method} ${template}`);
        }
        if (attempt < this.retries) {
          attempt += 1;
          await sleep(this.backoff * attempt);
          continue;
        }
        const message = error instanceof Error ? redactSecrets(error.message) : "Request failed";
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${template}`);
  }
}
