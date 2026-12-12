/**
 * Table-driven Security Center client core: URL building, single-flight OAuth
 * refresh and the hardened retrying transport with per-attempt timeouts.
 */
import { ApiError } from "./errors";
import {
  abortError,
  fillPath,
  parseBody,
  sanitizeHeaderValue,
  sleep,
  type RawResult,
  type SendOptions,
} from "./http";
import type {
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
  TokenProvider,
} from "./types";

/** API root of the Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";
/** API version of the Security Center preview document. */
export const DEFAULT_API_VERSION = "2017-08-01-preview";
const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Per-call settings of {@link SecurityCenterCore.call}. */
export interface CallOptions extends RequestOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/**
 * Typed client core for the Azure Security Center management API.
 *
 * Every operation is one `call` with a method, a path template and its path
 * parameters, so the package only declares its endpoint table.
 */
export class SecurityCenterCore {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inflightToken: Promise<string> | null = null;
  private cachedToken: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Current bearer token, refreshing at most once for all concurrent callers. */
  async getToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    if (this.cachedToken !== null) {
      return this.cachedToken;
    }
    if (this.inflightToken === null) {
      this.inflightToken = Promise.resolve()
        .then(() => this.tokenProvider?.() ?? "")
        .then((value) => {
          this.cachedToken = value;
          this.inflightToken = null;
          return value;
        })
        .catch((error: unknown) => {
          this.inflightToken = null;
          throw error;
        });
    }
    return this.inflightToken;
  }

  /** Invalidate the cached OAuth token (for example after a 401). */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /**
   * Execute one OpenAPI operation.
   *
   * `template` is the raw OpenAPI path; every `{name}` is filled from `params`
   * through the hardened path encoder.
   */
  async call<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string | undefined>>,
    options: CallOptions = {}
  ): Promise<T> {
    const path = fillPath(template, params);
    const result = await this.sendRaw(method, path, {
      query: options.query,
      body: options.body,
      signal: options.signal,
    });
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (options.signal?.aborted) {
      throw abortError();
    }

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      const controller = new AbortController();
      const timedOut = { value: false };
      const timer = setTimeout(() => {
        timedOut.value = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const bearer = await this.getToken();
        if (bearer !== undefined && bearer.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortError();
        }
        if (timedOut.value) {
          const timeoutError = new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
          timeoutError.name = "TimeoutError";
          if (!canRetry) {
            throw timeoutError;
          }
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        if (!canRetry) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1), options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    let delay = this.baseDelayMs * (attempt + 1);
    if (header !== null) {
      const seconds = Number(header.trim());
      if (header.trim().length > 0 && Number.isFinite(seconds) && seconds >= 0) {
        delay = seconds * 1000;
      } else {
        const at = Date.parse(header);
        if (!Number.isNaN(at)) {
          delay = Math.max(0, at - Date.now());
        }
      }
    }
    return Math.min(delay, this.maxRetryDelayMs);
  }
}
