/**
 * Reusable table-driven transport for the AWS Billing Conductor SDK.
 *
 * Origin locking, payload sanitization, header injection checks, single-flight
 * token refresh, timeouts, abort signals and retry with backoff live here once,
 * so a generated package only declares its operation table and typed surface.
 *
 * Only Web Standards are used: fetch, URL, URLSearchParams, Headers and
 * AbortController.
 */
import type {
  BillingConductorClientConfig,
  JsonObject,
  RequestOptions,
} from "./billing-conductor-types";
import {
  CRLF,
  appendQueryParams,
  fillPath,
  redactSecrets,
  sanitizeHeader,
  sanitizePayload,
} from "./secure-payload";

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://billingconductor.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Error thrown for every non-2xx response. */
export class BillingConductorApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BillingConductorApiError";
    this.status = status;
    this.body = body;
  }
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

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Sleeps for `ms`, rejecting early when `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
      reject(new Error("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function resolveBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Base URL must use http or https");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

/**
 * Transport shared by every generated Billing Conductor SDK client.
 *
 * A subclass adds `dispatch` plus its typed method surface; nothing here knows
 * which operations exist.
 */
export class BillingConductorTransport {
  private readonly baseOrigin: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: ((staleToken?: string) => Promise<string>) | undefined;
  private readonly authHeader: string;
  private cachedToken: string | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(config: BillingConductorClientConfig = {}) {
    const base = resolveBaseUrl(
      config.baseUrl ?? `https://billingconductor.${config.region ?? DEFAULT_REGION}.amazonaws.com`
    );
    this.baseOrigin = base.origin;
    this.defaultHeaders = { "Content-Type": "application/json", Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      const safe = sanitizeHeader(key, value);
      this.defaultHeaders[safe.name] = safe.value;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
    this.authHeader = config.authHeader ?? "Authorization";
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (CRLF.test(relative)) {
      throw new Error("Invalid CRLF sequence in request path");
    }
    const url = new URL(`${this.baseOrigin}${relative}`);
    if (url.origin !== this.baseOrigin || url.username !== "" || url.password !== "") {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Drops the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /**
   * Returns the token, sharing one in-flight refresh across concurrent callers.
   * A refresh failure is never cached, so the next caller starts a fresh attempt.
   */
  private authToken(): Promise<string | null> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.resolve(null);
    }
    if (this.cachedToken !== null) {
      return Promise.resolve(this.cachedToken);
    }
    if (this.pendingToken === null) {
      this.pendingToken = provider(this.cachedToken ?? undefined)
        .then((token) => {
          if (typeof token !== "string" || token.length === 0 || CRLF.test(token)) {
            throw new Error("Token provider returned an invalid token");
          }
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Refreshes once after a 401, sharing the refresh with concurrent callers. */
  private async refreshAfterUnauthorized(used: string): Promise<string | null> {
    if (this.cachedToken !== null && this.cachedToken !== used) {
      return this.cachedToken;
    }
    this.invalidateToken();
    return this.authToken();
  }

  /** One request: sanitization, auth, timeout, retry and error mapping. */
  protected async send(
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<unknown> {
    const external = options?.signal ?? this.signal;
    if (aborted(external)) {
      throw new Error(`Request aborted before dispatch: ${path}`);
    }
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const baseHeaders = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      const safe = sanitizeHeader(key, value);
      baseHeaders.set(safe.name, safe.value);
    }
    let token = await this.authToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(baseHeaders);
        if (token !== null) {
          headers.set(this.authHeader, token);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && token !== null) {
          const refreshed = await this.refreshAfterUnauthorized(token);
          if (refreshed !== null && attempt < this.maxRetries) {
            token = refreshed;
            continue;
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new BillingConductorApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BillingConductorApiError) {
          throw error;
        }
        if (aborted(external) || attempt >= this.maxRetries) {
          break;
        }
        try {
          await sleep(backoff(attempt, null), external);
        } catch {
          break;
        }
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(redactSecrets(lastError instanceof Error ? lastError.message : String(lastError)));
  }

  /** Builds the request path of one operation from its template, path params and query. */
  protected routePath(
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, string | number | readonly string[] | undefined>
  ): string {
    const path = template.split("#")[0] ?? template;
    return appendQueryParams(fillPath(path, pathParams), query);
  }
}
