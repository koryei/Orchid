/**
 * Request plumbing shared by the Azure Resource Management SDK: origin-pinned
 * URL assembly, bounded JSON payloads, per-attempt timeouts, single-flight
 * token refresh, retry with `Retry-After` backoff and secret redaction. Every
 * package operation is a one-row entry of the route table dispatched through
 * {@link ArmClient.request}.
 */
import {
  ApiError,
  appendQuery,
  assertSafeHeader,
  assertSafePayload,
  compilePath,
  delay,
  normalizePath,
  parseRetryAfter,
  redactSecrets,
  requireValue,
  sanitizePathParam,
} from "./guards";

export { ApiError };

/** OAuth access token handed to the client by a token provider. */
export interface KitToken {
  readonly accessToken: string;
  readonly tokenType?: string;
  readonly expiresAt?: number;
}

/** Source of OAuth access tokens, refreshed lazily by the client. */
export interface KitTokenProvider {
  getToken(): Promise<KitToken> | KitToken;
}

/** Constructor options of the generated client. */
export interface KitClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  maxDelayMs?: number;
  maxAuthRetries?: number;
  tokenProvider?: KitTokenProvider;
}

/** Per-API defaults the OpenAPI document declares. */
export interface KitDefaults {
  readonly baseUrl: string;
  readonly apiVersion: string;
}

/** Loose bag of path parameters, query parameters and an optional request body. */
export type RequestInput = Record<string, unknown>;

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const AUTH_STATUS = new Set([401, 403]);

/** Query parameters forwarded as `$name`; every other key is a path parameter or the body. */
const QUERY_KEYS = ["filter", "expand", "top"] as const;

const CONTENT_TYPE = "Content-Type";
const AUTHORIZATION = "Authorization";
const JSON_CONTENT_TYPE = "application/json";

/** Azure Resource Manager client shared by every generated ARM package. */
export class ArmClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly maxDelayMs: number;
  private readonly maxAuthRetries: number;
  private readonly apiVersion: string;
  private readonly apiVersionQuery: string;
  private readonly tokenProvider: KitTokenProvider | undefined;
  private token: KitToken | undefined;
  private inflightToken: Promise<KitToken> | undefined;
  private cachedOrigin: string | undefined;
  private cachedHeaders: Headers | undefined;
  private cachedJsonHeaders: Headers | undefined;

  constructor(options: KitClientOptions = {}, defaults: KitDefaults) {
    this.baseUrl = options.baseUrl ?? defaults.baseUrl;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.maxAuthRetries = options.maxAuthRetries ?? 1;
    this.apiVersion = options.apiVersion ?? defaults.apiVersion;
    this.apiVersionQuery = `api-version=${encodeURIComponent(this.apiVersion)}`;
    this.tokenProvider = options.tokenProvider;
  }

  /** Current cached OAuth token, if one has been acquired. */
  getToken(): KitToken | undefined {
    return this.token;
  }

  /** Validated base origin, resolved once per client. */
  private origin(): string {
    let origin = this.cachedOrigin;
    if (origin === undefined) {
      const base = new URL(this.baseUrl);
      if (base.protocol !== "https:" && base.protocol !== "http:") {
        throw new Error(`Unsupported protocol: ${base.protocol}`);
      }
      origin = base.origin;
      this.cachedOrigin = origin;
    }
    return origin;
  }

  /**
   * Single-flight token acquisition. Concurrent callers share one in-flight
   * refresh promise, so a burst of requests never triggers a token stampede.
   */
  private async acquireToken(force: boolean): Promise<KitToken> {
    const provider = this.tokenProvider;
    if (!provider) {
      throw new Error("No token provider configured");
    }
    const cached = this.token;
    if (!force && cached && (cached.expiresAt === undefined || cached.expiresAt > Date.now())) {
      return cached;
    }
    if (this.inflightToken) {
      return this.inflightToken;
    }
    const pending = (async (): Promise<KitToken> => {
      try {
        const fresh = await provider.getToken();
        if (!fresh || typeof fresh.accessToken !== "string" || fresh.accessToken.length === 0) {
          throw new Error("Token provider returned an empty access token");
        }
        if (/[\r\n\u0000]/.test(fresh.accessToken)) {
          throw new Error("Invalid CRLF sequence in access token");
        }
        this.token = fresh;
        return fresh;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Token acquisition failed: ${redactSecrets(reason)}`);
      } finally {
        this.inflightToken = undefined;
      }
    })();
    this.inflightToken = pending;
    return pending;
  }

  /** Builds and validates the configured static headers exactly once. */
  private buildStaticHeaders(): Headers {
    const headers = new Headers();
    const configured = this.headers;
    for (const key of Object.keys(configured)) {
      const value = configured[key];
      if (value === undefined) {
        continue;
      }
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    return headers;
  }

  /** Cached headers for the common (no token provider) path: zero allocation per call. */
  private staticHeaders(json: boolean): Headers {
    if (json) {
      let headers = this.cachedJsonHeaders;
      if (headers === undefined) {
        headers = this.buildStaticHeaders();
        headers.set(CONTENT_TYPE, JSON_CONTENT_TYPE);
        this.cachedJsonHeaders = headers;
      }
      return headers;
    }
    let headers = this.cachedHeaders;
    if (headers === undefined) {
      headers = this.buildStaticHeaders();
      this.cachedHeaders = headers;
    }
    return headers;
  }

  private async authHeaders(json: boolean, forced: boolean): Promise<Headers> {
    const headers = this.buildStaticHeaders();
    const token = await this.acquireToken(forced);
    headers.set(AUTHORIZATION, `${token.tokenType ?? "Bearer"} ${token.accessToken}`);
    if (json) {
      headers.set(CONTENT_TYPE, JSON_CONTENT_TYPE);
    }
    return headers;
  }

  /**
   * Assembles the request URL by concatenation. The `api-version` prefix is
   * precomputed per client and query parameters are read straight from the
   * caller input, so no `URL` object or query bag is allocated per call.
   */
  private buildUrl(path: string, input: RequestInput | undefined): string {
    let url = this.origin() + path + "?" + this.apiVersionQuery;
    if (input !== undefined) {
      for (const key of QUERY_KEYS) {
        url = appendQuery(url, key, input[key]);
      }
    }
    return url;
  }

  private async send<T>(method: string, url: string, body?: unknown): Promise<T> {
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafePayload(body);
      payload = JSON.stringify(body);
    }
    const json = payload !== undefined;
    const useToken = this.tokenProvider !== undefined;
    let lastError: unknown;
    let authAttempts = 0;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = useToken ? await this.authHeaders(json, authAttempts > 0) : this.staticHeaders(json);
      const controller = new AbortController();
      const timer = this.timeoutMs > 0 ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (AUTH_STATUS.has(response.status) && useToken && authAttempts < this.maxAuthRetries) {
          authAttempts++;
          this.token = undefined;
          attempt--;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
          const backoff = this.baseDelayMs * 2 ** attempt;
          const wait =
            retryAfterMs === undefined
              ? Math.min(backoff, this.maxDelayMs)
              : Math.min(retryAfterMs > 0 ? retryAfterMs : backoff, this.maxDelayMs);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const aborted = controller.signal.aborted;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs));
          continue;
        }
        if (aborted) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms`, 0, lastError);
        }
        if (error instanceof Error && !(error instanceof ApiError)) {
          throw new Error(redactSecrets(error.message));
        }
        throw error;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    }
    throw lastError ?? new Error("Request failed");
  }

  private async exists(url: string): Promise<boolean> {
    try {
      await this.send<undefined>("HEAD", url);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Generic dispatcher shared by every operation: path parameters are read from
   * the template, `filter`/`expand`/`top` become `$` query parameters, and a
   * `body` key (or the whole input for parameterless writes) is the JSON payload.
   */
  async request(method: string, template: string, input: RequestInput = {}): Promise<unknown> {
    const { parts, keys } = compilePath(template);
    let resolved = parts[0] ?? "";
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index] as string;
      resolved += sanitizePathParam(requireValue(key, input[key])) + (parts[index + 1] ?? "");
    }
    const path = normalizePath(resolved);
    const url = this.buildUrl(path, input);

    const body =
      "body" in input
        ? input.body
        : keys.length === 0 && (method === "POST" || method === "PUT" || method === "PATCH")
          ? input
          : undefined;
    if (method === "HEAD") {
      return this.exists(url);
    }
    return this.send<unknown>(method, url, body);
  }
}
