/**
 * Zero-dependency TypeScript SDK for the OnSched Utility API
 * (`apisguru-apis-onsched.com-utility-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/utility/v1/health/heartbeat", operationId: "get_health_heartbeat" },
  { method: "GET", path: "/utility/v1/health/threadinfo", operationId: "get_health_thread_info" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Liveness payload: the API answers with a plain string when healthy. */
export type Heartbeat = string;

/** Thread pool utilisation snapshot returned by the thread info endpoint. */
export interface ThreadPoolInfo {
  readonly availableCompletionThreads?: number;
  readonly availableWorkerThreads?: number;
  readonly maxCompletionThreads?: number;
  readonly maxWorkerThreads?: number;
  readonly minCompletionThreads?: number;
  readonly minWorkerThreads?: number;
  readonly occupiedCompletionThreads?: number;
  readonly occupiedWorkerThreads?: number;
}

/** OAuth2 client-credentials configuration for the OnSched identity provider. */
export interface OAuth2Options {
  /** OAuth2 client identifier. */
  clientId?: string;
  /** OAuth2 client secret. */
  clientSecret?: string;
  /** Token endpoint, defaults to the one advertised by the OpenAPI document. */
  tokenUrl?: string;
  /** Scopes requested from the identity provider (default `OnSchedApi`). */
  scopes?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  /** OAuth2 client-credentials settings; bearer tokens are fetched on demand. */
  oauth2?: OAuth2Options;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

/** A cached OAuth2 access token and its absolute expiry timestamp. */
interface CachedToken {
  readonly accessToken: string;
  readonly expiresAt: number;
}

/** Token endpoint response shape (RFC 6749 §5.1 subset). */
interface TokenResponse {
  readonly access_token?: string;
  readonly expires_in?: number;
  readonly token_type?: string;
}

/** Numeric fields of {@link ThreadPoolInfo}, used for runtime narrowing. */
const THREAD_POOL_FIELDS = [
  "availableCompletionThreads",
  "availableWorkerThreads",
  "maxCompletionThreads",
  "maxWorkerThreads",
  "minCompletionThreads",
  "minWorkerThreads",
  "occupiedCompletionThreads",
  "occupiedWorkerThreads",
] as const;

const DEFAULT_BASE_URL = "https://sandbox-api.onsched.com";
const DEFAULT_TOKEN_URL = "https://sandbox-identity.onsched.com/connect/token";
const DEFAULT_SCOPES: readonly string[] = ["OnSchedApi"];
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Decode a response body, falling back to the raw text when it is not JSON. */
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

/** Narrow an unknown payload to {@link ThreadPoolInfo}. */
function asThreadPoolInfo(value: unknown): ThreadPoolInfo {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError("Malformed thread pool payload", 200, value);
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const key of THREAD_POOL_FIELDS) {
    const raw = source[key];
    if (typeof raw === "number" && Number.isFinite(raw)) {
      out[key] = raw;
    }
  }
  return out as ThreadPoolInfo;
}

/**
 * Typed client for the OnSched Utility API.
 *
 * @example
 * const client = new OrchidClient({ oauth2: { clientId: id, clientSecret: secret } });
 * const info = await client.getThreadInfo();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly oauth2: OAuth2Options;
  private token: CachedToken | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.oauth2 = options.oauth2 ?? {};
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /utility/v1/health/heartbeat` — service liveness probe. */
  async getHealthHeartbeat(options: RequestOptions = {}): Promise<Heartbeat> {
    const body = await this.request<unknown>("GET", "/utility/v1/health/heartbeat", {}, options);
    if (typeof body === "string") {
      return body;
    }
    if (body === undefined) {
      return "";
    }
    return JSON.stringify(body);
  }

  /** `GET /utility/v1/health/threadinfo` — thread pool utilisation snapshot. */
  async getThreadInfo(options: RequestOptions = {}): Promise<ThreadPoolInfo> {
    const body = await this.request<unknown>("GET", "/utility/v1/health/threadinfo", {}, options);
    return asThreadPoolInfo(body);
  }

  /** Drop the cached bearer token so the next call re-authenticates. */
  invalidateToken(): void {
    this.token = null;
  }

  /**
   * Resolve a bearer token, sharing a single in-flight refresh between
   * concurrent callers so the identity provider is never stampeded.
   */
  async getAccessToken(options: RequestOptions = {}): Promise<string> {
    if (this.token !== null && this.token.expiresAt > Date.now() + 30_000) {
      return this.token.accessToken;
    }
    if (this.pendingToken !== null) {
      return this.pendingToken;
    }
    const refresh = this.fetchAccessToken(options).finally(() => {
      this.pendingToken = null;
    });
    this.pendingToken = refresh;
    return refresh;
  }

  private async fetchAccessToken(options: RequestOptions): Promise<string> {
    const { clientId, clientSecret } = this.oauth2;
    if (!clientId || !clientSecret) {
      throw new Error("OAuth2 clientId and clientSecret are required");
    }
    const tokenUrl = this.oauth2.tokenUrl ?? DEFAULT_TOKEN_URL;
    const scopes = this.oauth2.scopes ?? DEFAULT_SCOPES;
    const body = new URLSearchParams();
    body.set("grant_type", "client_credentials");
    if (scopes.length > 0) {
      body.set("scope", scopes.join(" "));
    }
    const headers = new Headers();
    headers.set("Content-Type", "application/x-www-form-urlencoded");
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Basic ${btoa(`${clientId}:${clientSecret}`)}`);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const response = await this.fetchFn(tokenUrl, {
        method: "POST",
        headers,
        body: body.toString(),
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (!response.ok) {
        throw new ApiError(`OAuth2 token request failed with HTTP ${response.status}`, response.status, parsed);
      }
      const tokenResponse = (parsed ?? {}) as TokenResponse;
      if (typeof tokenResponse.access_token !== "string" || tokenResponse.access_token.length === 0) {
        throw new ApiError("OAuth2 token response missing access_token", response.status, parsed);
      }
      const expiresIn = typeof tokenResponse.expires_in === "number" ? tokenResponse.expires_in : 300;
      this.token = {
        accessToken: tokenResponse.access_token,
        expiresAt: Date.now() + expiresIn * 1000,
      };
      return tokenResponse.access_token;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const needsAuth = Boolean(this.oauth2.clientId && this.oauth2.clientSecret);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (needsAuth) {
          headers.set("Authorization", `Bearer ${await this.getAccessToken(options)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && needsAuth && attempt < this.maxRetries) {
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
