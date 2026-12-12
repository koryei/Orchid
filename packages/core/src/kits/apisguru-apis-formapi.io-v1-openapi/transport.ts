/**
 * Transport core of the DocSpring API v1 SDK.
 *
 * One hardened request choke point plus a table-driven dispatch surface; the
 * endpoint methods are installed on the prototype by `methods.ts`.
 */
import { AbortedError, RETRYABLE_STATUS, backoffDelay, parseRetryAfter } from "./retry-policy";
import {
  assertSafeJson,
  assertSafeKey,
  callerAborted,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  basicAuthHeader,
} from "./security";
import { ROWS } from "./endpoints";
import type {
  ClientOptions,
  FetchLike,
  PathParams,
  QueryParams,
  RequestBody,
  RequestOptions,
  RetryStrategy,
  TokenProvider,
} from "./models";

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

const MAX_PAYLOAD_BYTES = 1_000_000;
const MAX_RESPONSE_BYTES = 8_000_000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Typed client for the DocSpring API v1.
 *
 * The per-operation methods are added to the prototype by `installMethods`.
 */
export class DocspringClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly authorization: string | undefined;
  private readonly authProvider: TokenProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly retryStrategy: RetryStrategy;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://api.docspring.com/api/v1";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.retryStrategy = options.retryStrategy ?? "exponential";
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.authProvider = options.authProvider;
    const id = options.apiTokenId;
    const secret = options.apiTokenSecret;
    this.authorization =
      id !== undefined && id.length > 0 && secret !== undefined && secret.length > 0
        ? basicAuthHeader(id, secret)
        : undefined;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The origin always comes from the configured `baseUrl`: path parameters,
   * query values and the path template itself can never change it.
   */
  buildUrl(path: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in baseUrl are not allowed");
    }
    const [rawPath, rawSearch] = path.split("?");
    const resolved = (rawPath ?? "").replace(/\{([^}]+)\}/g, (_match, key: string) => {
      assertSafeKey(key);
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const url = new URL(
      `${base.origin}${base.pathname.replace(/\/+$/, "")}/${resolved.replace(/^\//, "")}`
    );
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in URL are not allowed");
    }
    for (const [key, value] of rawSearch ? new URLSearchParams(rawSearch) : []) {
      assertSafeKey(key);
      url.searchParams.set(key, value);
    }
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Resolve the current `Authorization` header, collapsing concurrent refreshes.
   *
   * Token validation lives inside the shared promise, so every waiter sees the
   * same verdict: a burst of parallel requests can never let an unvalidated
   * token reach the wire, and a failed refresh is shared instead of retried
   * once per waiter.
   */
  private async authorizationHeader(): Promise<string | undefined> {
    const provider = this.authProvider;
    if (provider === undefined) {
      return this.authorization;
    }
    let inFlight = this.refreshInFlight;
    if (inFlight === null) {
      const started: Promise<string> = Promise.resolve()
        .then(() => provider.getToken())
        .then((token) => {
          if (typeof token !== "string" || token.length === 0 || /[\r\n]/.test(token)) {
            throw new Error("Token provider returned an invalid token");
          }
          return token;
        });
      this.refreshInFlight = started;
      const settle = (): void => {
        if (this.refreshInFlight === started) {
          this.refreshInFlight = null;
        }
      };
      started.then(settle, settle);
      inFlight = started;
    }
    return `Bearer ${await inFlight}`;
  }

  /** Dispatch endpoint row `index` (see `ROWS`). */
  dispatch<T>(
    index: number,
    options: RequestOptions = {},
    params: PathParams = {},
    query: QueryParams = {},
    body?: RequestBody,
    rawBody?: string,
    contentType?: string
  ): Promise<T> {
    const row = ROWS[index] as readonly [string, string, string];
    return this.send<T>(row[0], row[1], params, query, body, rawBody, contentType, options);
  }

  /** Send one request with retries, timeout and every input guard applied. */
  async send<T>(
    method: string,
    path: string,
    pathParams: PathParams = {},
    query: QueryParams = {},
    body?: RequestBody,
    rawBody?: string,
    contentType?: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const payload = rawBody ?? (body === undefined ? undefined : JSON.stringify(body));
    if (payload !== undefined && payload.length > MAX_PAYLOAD_BYTES) {
      throw new Error("Payload too large");
    }
    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      const signal = options.signal;
      if (callerAborted(signal)) {
        throw new AbortedError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      let delayMs: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const authorization = await this.authorizationHeader();
        if (authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(authorization));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", contentType ?? "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new Error("Response body too large");
        }
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text.slice(0, 500));
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          delayMs = this.nextDelay(response, attempt);
        } else {
          throw new ApiError(
            redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
            response.status,
            parsed
          );
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        // A caller-driven abort is terminal: retrying can never succeed.
        if (callerAborted(signal)) {
          throw new AbortedError();
        }
        if (!canRetry) {
          throw timedOut
            ? new Error(redactSecrets(`Request timed out after ${this.timeoutMs}ms`))
            : new Error(error instanceof Error ? redactSecrets(error.message) : "Request failed");
        }
        delayMs = this.nextDelay(null, attempt);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
      if (delayMs !== null) {
        await sleep(delayMs);
      }
    }
  }

  private nextDelay(response: Response | null, attempt: number): number {
    return backoffDelay(
      parseRetryAfter(response?.headers.get("Retry-After") ?? null),
      attempt,
      this.baseDelayMs,
      this.retryStrategy === "exponential"
    );
  }
}
